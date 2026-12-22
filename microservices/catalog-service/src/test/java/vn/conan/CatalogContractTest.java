package vn.conan;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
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

  private RequestSpecification writeAs(String role, Object body) {
    return given().contentType("application/json").header("X-Conan-Request", "1")
        .header("X-Internal-Auth", SECRET).header("X-User-Id", "catalog-editor")
        .header("X-User-Role", role).body(body);
  }

  private BookRequest bookWith(String cover, String preview) {
    return new BookRequest("Preview test", "Author", "Mystery", "Description", cover, preview);
  }

  private void assertStorefront(int id, String cover, String preview) {
    given().get("/api/catalog").then().statusCode(200)
        .body("find { it.id == " + id + " }.coverUrl", equalTo(cover))
        .body("find { it.id == " + id + " }", not(hasKey("previewJson")));
    given().get("/api/catalog/{id}", id).then().statusCode(200)
        .body("coverUrl", equalTo(cover)).body("previewJson", equalTo(preview));
  }

  @Test
  void adminCreatesAndStaffUpdatesStorefrontCoverAndPreview() {
    String cover = "https://example.com/books/cover.jpg?size=large";
    String preview = "{\"pages\":[\"One\",\"Two\",\"Three\",\"Four\",\"Five\"]}";
    int id = writeAs("admin", bookWith(" " + cover + " ", " " + preview + " "))
        .post("/api/catalog").then().statusCode(200)
        .body("coverUrl", equalTo(cover)).body("previewJson", equalTo(preview))
        .extract().path("id");
    assertStorefront(id, cover, preview);

    String webp = "data:image/webp;base64," + "AAAA".repeat(45000);
    String pageImg = "data:image/webp;base64," + "AAAA".repeat(25000);
    String fiveImages = "{\"pages\":[" + String.join(",",
        Collections.nCopies(5, "{\"imageUrl\":\"" + pageImg + "\"}")) + "]}";
    writeAs("staff", bookWith(webp, fiveImages)).put("/api/catalog/{id}", id).then().statusCode(200)
        .body("coverUrl", equalTo(webp)).body("previewJson", equalTo(fiveImages));
    assertStorefront(id, webp, fiveImages);

    writeAs("staff", bookWith("  ", "\t")).put("/api/catalog/{id}", id).then().statusCode(200);
    assertStorefront(id, null, null);
  }

  @Test
  void rejectsUnsafeCoversAndInvalidPreviewObjects() {
    String cover = "/covers/example.png";
    int id = writeAs("staff", bookWith(cover, "{}")).post("/api/catalog").then().statusCode(200)
        .extract().path("id");
    for (String unsafe : List.of("javascript:alert(1)", "data:image/svg+xml;base64,AAAA",
        "data:text/html;base64,AAAA", "//example.com/image", "https:///missing-host",
        "http://example.com/a b", "/covers/a\nb")) {
      writeAs("admin", bookWith(unsafe, null)).post("/api/catalog").then().statusCode(400)
          .body("message", equalTo("Ảnh bìa không hợp lệ. Vui lòng dùng liên kết HTTPS hoặc ảnh PNG/JPG/WebP."));
    }
    writeAs("staff", bookWith("javascript:alert(1)", "{}")).put("/api/catalog/{id}", id)
        .then().statusCode(400);
    for (String unsafePreviewImg : List.of(
        "{\"pages\":[{\"imageUrl\":\"javascript:alert(1)\"}]}",
        "{\"pages\":[{\"imageUrl\":\"data:image/svg+xml;base64,AAAA\"}]}")) {
      writeAs("admin", bookWith(cover, unsafePreviewImg)).post("/api/catalog").then().statusCode(400)
          .body("message", equalTo("Ảnh đọc thử không hợp lệ. Vui lòng dùng liên kết HTTPS hoặc ảnh PNG/JPG/WebP."));
    }
    for (String invalid : List.of("{", "[]", "null", "{} {}")) {
      writeAs("staff", bookWith(cover, invalid)).put("/api/catalog/{id}", id).then().statusCode(400);
    }
    writeAs("admin", bookWith("/" + "a".repeat(200000), null)).post("/api/catalog")
        .then().statusCode(400);
    writeAs("admin", bookWith(null, "{\"text\":\"" + "a".repeat(1000000) + "\"}"))
        .post("/api/catalog").then().statusCode(400);
    assertStorefront(id, cover, "{}");
  }

  @Test
  void persistsVariantDiscountsAndStockAdjustments() {
    String cover = "http://example.com/cover.png";
    String preview = "{\"pages\":[1,2,3,4,5]}";
    int id = catalog.create(bookWith(cover, preview)).id();
    String variants = "/api/catalog/" + id + "/variants";
    writeAs("admin", new VariantRequest(1, "Paperback", 50000, 6, 91))
        .post(variants).then().statusCode(400);
    int sku = writeAs("admin", new VariantRequest(1, "Paperback", 50000, 6, 20))
        .post(variants).then().statusCode(200)
        .body("coverUrl", equalTo(cover)).body("previewJson", equalTo(preview))
        .body("variants[0].salePercent", equalTo(20)).extract().path("variants[0].id");
    given().get("/api/catalog/{id}", id).then().statusCode(200)
        .body("variants[0].salePercent", equalTo(20)).body("variants[0].price", equalTo(40000));

    String stock = "/api/catalog/stock/" + sku;
    writeAs("staff", new StockAdjustmentRequest(1, null, -1)).post(stock).then().statusCode(400);
    writeAs("staff", new StockAdjustmentRequest(2, null, 90)).post(stock).then().statusCode(200)
        .body("on_hand", equalTo(8));
    given().get("/api/catalog/{id}", id).then().statusCode(200)
        .body("variants[0].salePercent", equalTo(90)).body("variants[0].price", equalTo(5000));
    writeAs("staff", new StockAdjustmentRequest(0, null, 0)).post(stock).then().statusCode(200);
    given().get("/api/catalog/{id}", id).then().statusCode(200)
        .body("variants[0].salePercent", equalTo(0)).body("variants[0].price", equalTo(50000));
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

  @Test
  void managesGenresWithValidationRenameCascadeAndDeleteGuard() {
    given().get("/api/catalog/genres").then().statusCode(200)
        .body("size()", greaterThanOrEqualTo(12))
        .body("name", hasItems("Trinh thám", "Kỳ ảo", "Hành động"));

    writeAs("staff", new GenreRequest("Tiên hiệp", "Tu tiên")).post("/api/catalog/genres")
        .then().statusCode(403);

    int genreId = writeAs("admin", new GenreRequest("Tiên hiệp", "Truyện tu luyện"))
        .post("/api/catalog/genres").then().statusCode(201)
        .body("name", equalTo("Tiên hiệp"))
        .body("active", equalTo(true))
        .body("bookCount", equalTo(0))
        .extract().path("id");

    // Duplicate case-insensitive name rejected
    writeAs("admin", new GenreRequest("tiên hiệp", "Trùng")).post("/api/catalog/genres")
        .then().statusCode(409);

    // Create a book using the new genre
    int bookId = writeAs("admin", new BookRequest("Đỉnh phong", "Tác giả", "Tiên hiệp", "Mô tả"))
        .post("/api/catalog").then().statusCode(200).extract().path("id");

    // Deleting a genre currently used by an active book is blocked
    writeAs("admin", Map.of()).delete("/api/catalog/genres/{id}", genreId)
        .then().statusCode(409);

    // Renaming cascades to books and evicts cache
    writeAs("admin", new GenreRequest("Huyền huyễn", "Mô tả mới"))
        .put("/api/catalog/genres/{id}", genreId).then().statusCode(200)
        .body("name", equalTo("Huyền huyễn"))
        .body("bookCount", equalTo(1));
    given().get("/api/catalog/{id}", bookId).then().statusCode(200)
        .body("genre", equalTo("Huyền huyễn"));

    // Hiding removes from public list but keeps in admin list
    writeAs("admin", new GenreActiveRequest(false))
        .patch("/api/catalog/genres/{id}/active", genreId).then().statusCode(200)
        .body("active", equalTo(false));
    given().get("/api/catalog/genres").then().statusCode(200)
        .body("id", not(hasItem(genreId)));
    given().header("X-Internal-Auth", SECRET).header("X-User-Id", "admin").header("X-User-Role", "admin")
        .get("/api/catalog/genres/admin").then().statusCode(200)
        .body("find { it.id == " + genreId + " }.active", equalTo(false));

    // Archive book -> genre bookCount becomes 0 -> delete succeeds
    writeAs("admin", Map.of()).delete("/api/catalog/{id}", bookId).then().statusCode(204);
    writeAs("admin", Map.of()).delete("/api/catalog/genres/{id}", genreId).then().statusCode(204);
  }
}
