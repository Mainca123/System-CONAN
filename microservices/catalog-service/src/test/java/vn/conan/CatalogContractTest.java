package vn.conan;

import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import vn.conan.modules.catalog.api.*;
import vn.conan.modules.catalog.application.*;
import vn.conan.modules.catalog.domain.*;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

@QuarkusTest
class CatalogContractTest {
  private static final String SECRET = "conan-internal-dev-secret";
  @Inject CatalogService catalog;
  @Inject PromotionService promotions;

  private io.restassured.response.ValidatableResponse post(String path, Object body) {
    return given().contentType("application/json").header("X-Internal-Auth", SECRET).body(body)
        .post("/internal/catalog/" + path).then();
  }

  @Test
  void exposesOperationalEndpoints() {
    given().get("/q/health/ready").then().statusCode(200)
        .body("checks.find { it.name == 'catalog-service' }.data.rabbitmq", equalTo("disabled"));
    given().get("/q/health/live").then().statusCode(200).body("status", equalTo("UP"));
    given().get("/q/health").then().statusCode(200).body("status", equalTo("UP"));
    given().get("/q/metrics").then().statusCode(200).body(containsString("jvm_"));
    given().get("/q/swagger-ui/").then().statusCode(200).body(containsString("SwaggerUIBundle"));
  }

  @Test
  void quotesPromotionsAndLocksTheEntireReservationExactlyOnce() {
    int book = catalog.create(new BookRequest("Inventory test", "Author", "Mystery", "Description")).id();
    int sku = catalog.addVariant(book, new VariantRequest(1, "Paperback", 50000, 6, 10)).variants().get(0).id();
    var campaign = promotions.create(new PromotionRequest("Weekend", "", DiscountType.PERCENT, new BigDecimal("30"),
        Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600), 10, 5, null,
        List.of(new PromotionTargetDto(PromotionTargetType.BOOK, String.valueOf(book)))));
    promotions.activate(campaign.id());
    var items = List.of(Map.of("skuId", sku, "qty", 2));
    var quote = Map.of("items", items);
    post("quote", quote).statusCode(200).body("items[0].effectivePrice", equalTo(35000))
        .body("items[0].promotionCampaignId", equalTo(campaign.id()));
    String id = UUID.randomUUID().toString();
    var hold = Map.of("orderId", id, "userId", "customer", "items", items);
    var change = Map.of("orderId", id, "actor", "staff", "items", items);
    post("reserve", hold).statusCode(200).body("reserved", equalTo(true));
    post("reserve", hold).statusCode(200);
    post("quote", quote).body("items[0].reserved", equalTo(2)).body("items[0].stock", equalTo(6));
    post("commit", change).statusCode(200);
    post("commit", change).statusCode(200);
    post("quote", quote).body("items[0].reserved", equalTo(0)).body("items[0].stock", equalTo(4));
    post("restock", change).statusCode(200);
    post("restock", change).statusCode(200);

    String second = UUID.randomUUID().toString();
    post("reserve", Map.of("orderId", second, "userId", "reader", "items", items)).statusCode(200);
    post("release", Map.of("orderId", second, "actor", "reader", "items", items)).statusCode(200);
    post("quote", quote).body("items[0].stock", equalTo(6)).body("items[0].available", equalTo(6));
    post("reserve", Map.of("orderId", "unavailable", "userId", "reader", "items",
        List.of(Map.of("skuId", sku, "qty", 2), Map.of("skuId", Integer.MAX_VALUE, "qty", 1))))
        .statusCode(200).body("reason", equalTo("OUT_OF_STOCK"));
    post("quote", quote).body("items[0].available", equalTo(6));
    given().header("X-Internal-Auth", SECRET).get("/internal/catalog/books-for-rag").then().statusCode(200)
        .body("find { it.id == " + book + " }.variants[0].effectivePrice", equalTo(35000));
    given().header("X-Internal-Auth", SECRET).get("/internal/catalog/summary").then().statusCode(200)
        .body("totalBooks", greaterThanOrEqualTo(16)).body("activePromotions", greaterThan(0));
  }

  @Test
  void baselinesAnExistingSharedSchemaWithoutChangingItsCatalog() throws Exception {
    String url = "jdbc:h2:mem:preexisting-catalog;MODE=MySQL";
    try (var db = java.sql.DriverManager.getConnection(url, "sa", "");
         var sql = db.createStatement()) {
      sql.execute("CREATE TABLE books(id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(150))");
      sql.execute("INSERT INTO books(id,title) VALUES (37,'Existing title')");
      var flyway = org.flywaydb.core.Flyway.configure().dataSource(url, "sa", "")
          .table("flyway_history_catalog").baselineOnMigrate(true).baselineVersion("0").load();
      flyway.migrate();
      flyway.migrate();
      try (var books = sql.executeQuery("SELECT id,title FROM books")) {
        assertTrue(books.next());
        assertEquals(37, books.getInt(1));
        assertEquals("Existing title", books.getString(2));
        assertFalse(books.next());
      }
      try (var skus = sql.executeQuery("SELECT COUNT(*) FROM sku")) {
        assertTrue(skus.next());
        assertEquals(0, skus.getInt(1));
      }
    }
  }

  @Test
  void servesSeededBooksAndRequiresTrustedGatewayForWrites() {
    given().get("/api/catalog").then().statusCode(200).body("size()", greaterThanOrEqualTo(15));
    given().header("X-Request-Id", "catalog-test").get("/internal/catalog/summary").then().statusCode(403)
        .header("X-Request-Id", "catalog-test").body("requestId", equalTo("catalog-test"));
    var book = Map.of("title","Gateway test", "author","A", "genre","Test", "description","Example");
    given().contentType("application/json").header("X-Conan-Request","1").header("X-User-Id","user")
        .header("X-User-Role","admin").body(book).post("/api/catalog").then().statusCode(401);
    given().contentType("application/json").header("X-Conan-Request","1").header("X-User-Id","user")
        .header("X-Internal-Auth",SECRET).header("X-User-Role","admin").body(book)
        .post("/api/catalog").then().statusCode(200).body("title",equalTo("Gateway test"));
  }
}
