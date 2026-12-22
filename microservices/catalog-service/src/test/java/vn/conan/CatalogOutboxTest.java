package vn.conan;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import jakarta.inject.Inject;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import vn.conan.common.internal.CatalogBook;
import vn.conan.modules.catalog.api.*;
import vn.conan.modules.catalog.application.*;
import vn.conan.modules.catalog.domain.*;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.*;

@QuarkusTest
@TestProfile(CatalogOutboxTest.OutboxProfile.class)
class CatalogOutboxTest {
  public static class OutboxProfile implements QuarkusTestProfile {
    @Override public Map<String, String> getConfigOverrides() {
      // Exercise real transactional inserts, leaving the broker worker stopped.
      return Map.of("conan.rabbitmq.enabled", "true", "quarkus.scheduler.enabled", "false",
          "quarkus.datasource.jdbc.url", "jdbc:h2:mem:outbox-test;MODE=MySQL;DB_CLOSE_DELAY=-1");
    }
  }

  @Inject DataSource db;
  @Inject ObjectMapper json;
  @Inject CatalogService catalog;
  @Inject PromotionService promotions;

  @Test
  void persistsCurrentRagSnapshotsEvenWhenBrokerIsOffline() throws Exception {
    given().get("/q/health/ready").then().statusCode(503)
        .body("checks.find { it.name == 'catalog-service' }.data.rabbitmq", equalTo("disconnected"));
    given().get("/q/health/live").then().statusCode(200);
    int id = catalog.create(new BookRequest("Original", "Author", "Mystery", "Example")).id();
    catalog.edit(id, new BookRequest("Edited", "Author", "Mystery", "Example"));
    int sku = catalog.addVariant(id, new VariantRequest(3, "Paperback", 50000, 4, 0)).variants().get(0).id();
    catalog.adjustStock(sku, new StockAdjustmentRequest(2, 60000));
    var campaign = promotions.create(new PromotionRequest("Weekend", "", DiscountType.PERCENT,
        BigDecimal.TEN, Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600), 10, 5, null,
        List.of(new PromotionTargetDto(PromotionTargetType.BOOK, String.valueOf(id)))));
    promotions.activate(campaign.id());
    promotions.pause(campaign.id());

    List<CatalogBook> events = new ArrayList<>();
    try (var connection = db.getConnection(); var sql = connection.createStatement();
         var rows = sql.executeQuery("SELECT routing_key,payload FROM catalog_event_outbox ORDER BY id")) {
      while (rows.next()) {
        assertEquals("catalog.book.upserted", rows.getString(1));
        events.add(json.readValue(rows.getString(2), CatalogBook.class));
      }
    }
    assertEquals(6, events.size());
    assertTrue(events.stream().allMatch(book -> book.id() == id));
    assertEquals("Original", events.get(0).title());
    assertEquals("Edited", events.get(1).title());
    var variants = events.subList(2, 6).stream().map(book -> book.variants().get(0)).toList();
    assertTrue(variants.stream().allMatch(v -> v.id() == sku && v.volume() == 3));
    assertEquals(List.of(4, 6, 6, 6), variants.stream().map(CatalogBook.Variant::available).toList());
    assertEquals(List.of(50000, 60000, 54000, 60000),
        variants.stream().map(CatalogBook.Variant::effectivePrice).toList());
    assertEquals(60000, variants.get(2).price());
    assertTrue(events.get(4).hasPromotion());
    assertFalse(events.get(5).hasPromotion());
  }
}
