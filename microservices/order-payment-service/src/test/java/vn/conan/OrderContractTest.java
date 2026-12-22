package vn.conan;

import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import java.time.Instant;
import java.util.*;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.junit.jupiter.api.Test;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

@QuarkusTest
@QuarkusTestResource(InternalServicesStub.class)
class OrderContractTest {
  private static final String SECRET = "conan-internal-dev-secret";
  private static final List<Map<String,Integer>> ITEMS = List.of(Map.of("sku", 7, "qty", 2));
  @ConfigProperty(name = "quarkus.rest-client.catalog.url") String stubUrl;

  @jakarta.inject.Inject vn.conan.modules.orders.application.StockCommands commands;

  private RequestSpecification user(String role) {
    return given().contentType("application/json").header("X-Internal-Auth",SECRET).header("X-Conan-Request","1")
        .header("X-User-Id",role + "-id").header("X-User-Email",role + "@example.test")
        .header("X-User-Name","Reader").header("X-User-Role",role);
  }

  private Map<String,Object> cart() {
    var body = new HashMap<String,Object>();
    body.put("recipient","Reader");
    body.put("phone","0901234567");
    body.put("addressDetails",Map.of("provinceCode","01","wardCode","00004","detail","12 Hoa Binh"));
    body.put("payment","ONLINE");
    body.put("awaitPayment",true);
    body.put("items",ITEMS);
    return body;
  }

  private io.restassured.response.ValidatableResponse webhook(Object body) throws Exception {
    String payload = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(body);
    long now = Instant.now().getEpochSecond();
    String signature = vn.conan.modules.orders.infrastructure.SepayWebhookAuthenticator.hmacSha256Hex(
        "local-contract-test-secret", now + "." + payload);
    return given().contentType("application/json").header("X-SePay-Timestamp",now)
        .header("X-SePay-Signature","sha256=" + signature).body(payload)
        .post("/api/payments/webhook/sepay").then();
  }

  @Test
  void exposesOperationalEndpoints() {
    given().get("/q/health/ready").then().statusCode(200)
        .body("checks.find { it.name == 'order-payment-service' }.data.rabbitmq", equalTo("disabled"));
    given().get("/q/health/live").then().statusCode(200).body("status", equalTo("UP"));
    given().get("/q/health").then().statusCode(200).body("status", equalTo("UP"));
    given().get("/q/metrics").then().statusCode(200).body(containsString("jvm_"));
    given().get("/q/swagger-ui/").then().statusCode(200).body(containsString("SwaggerUIBundle"));
  }

  @Test
  void rollsBackRemoteStockWhenSnapshotValidationFails() {
    var body = cart();
    body.put("snapshotToken","stale-snapshot");
    user("customer").header("Idempotency-Key","retry-checkout").body(body).post("/api/orders")
        .then().statusCode(409);
    var calls = given().get(stubUrl + "/calls").jsonPath().getList("$",String.class);
    String reserve = calls.stream().filter(s -> s.startsWith("/internal/catalog/reserve:"))
        .reduce((first,last) -> last).orElseThrow();
    assertTrue(calls.contains(reserve.replace("/reserve:", "/release:")));
    body.remove("snapshotToken");
    user("customer").header("Idempotency-Key","retry-checkout").body(body).post("/api/orders")
        .then().statusCode(200).body("status",equalTo("PENDING"));
  }

  @Test
  void snapshotsVoucherCheckoutReconciliationAndReturn() throws Exception {
    var voucher = Map.of("code","SAVE10","discountType","PERCENT","discountValue",10,"quantity",5,
        "active",true,"visibility","PUBLIC","startDate",Instant.now().minusSeconds(60).toString(),
        "endDate",Instant.now().plusSeconds(3600).toString());
    user("admin").body(voucher).post("/api/vouchers/admin").then().statusCode(200);
    user("customer").post("/api/vouchers/claim/SAVE10").then().statusCode(200);
    user("customer").body(Map.of("code","SAVE10","items",ITEMS)).post("/api/vouchers/preview")
        .then().statusCode(200).body("finalTotal",equalTo(72000));
    String token = user("customer").body(ITEMS).post("/api/orders/snapshot").then().statusCode(200)
        .body("subtotal",equalTo(80000)).extract().path("token");
    var body = cart();
    body.put("voucherCode","SAVE10");
    body.put("snapshotToken",token);
    String key = UUID.randomUUID().toString();
    var order = user("customer").header("Idempotency-Key",key).body(body).post("/api/orders").then()
        .statusCode(200).body("total",equalTo(72000)).body("address",equalTo("12 Hoa Binh, Ha Noi"))
        .body("status",equalTo("PENDING")).extract();
    String id = order.path("id"), code = order.path("orderCode");
    user("customer").header("Idempotency-Key",key).body(body).post("/api/orders").then()
        .statusCode(200).body("id",equalTo(id));

    body.put("awaitPayment",false);
    user("customer").header("Idempotency-Key",key).body(body).post("/api/orders").then().statusCode(409);

    var bank = Map.of("id","bank-transfer-1","transferAmount",71000,"content","PAY " + code);
    given().contentType("application/json").body(bank).header("X-Request-Id", "payment-test")
        .post("/api/payments/webhook/sepay").then().statusCode(401).header("Cache-Control", "no-store")
        .header("X-Request-Id", "payment-test").body("requestId", equalTo("payment-test"));
    webhook(bank).statusCode(200).header("Cache-Control", "no-store").body("outcome",equalTo("UNDERPAID"));
    webhook(bank).statusCode(200).body("outcome",equalTo("DUPLICATE"));
    user("admin").body(Map.of("action","ACCEPT")).post("/api/payments/admin/" + id + "/reconcile")
        .then().statusCode(200);
    metrics().body("confirmedOrders",greaterThanOrEqualTo(1)).body("totalRevenue",greaterThanOrEqualTo(72000))
        .body("topBooks.title",hasItem("Mystery"));

    for (String state : List.of("SHIPPED","DELIVERED")) {
      user("admin").body(Map.of("status",state)).patch("/api/orders/admin/" + id).then().statusCode(204);
      metrics().body("ordersByStatus." + state, greaterThanOrEqualTo(1));
    }
    user("customer").post("/api/orders/" + id + "/confirm-received").then().statusCode(200)
        .body("status",equalTo("COMPLETED"));
    int returnId = user("customer").body(Map.of("orderId",id,"reason","Damaged cover")).post("/api/returns")
        .then().statusCode(200).body("status",equalTo("PENDING")).extract().path("id");
    metrics().body("pendingReturns",equalTo(1));
    user("admin").body(Map.of()).post("/api/returns/admin/" + returnId + "/approve").then()
        .statusCode(200).body("status",equalTo("APPROVED"));
    user("admin").body(Map.of()).post("/api/returns/admin/" + returnId + "/refund").then()
        .statusCode(200).body("status",equalTo("COMPLETED"));
    var calls = given().get(stubUrl + "/calls").jsonPath().getList("$",String.class);
    assertEquals(1, Collections.frequency(calls, "/internal/catalog/reserve:" + id));
    assertTrue(calls.contains("/internal/catalog/commit:" + id));
    assertTrue(calls.contains("/internal/catalog/restock:" + id));
  }

  @Test
  void cancellationReleasesTheReservation() {
    String id = user("customer").header("Idempotency-Key","cancel").body(cart()).post("/api/orders")
        .then().statusCode(200).extract().path("id");
    given().post(stubUrl + "/unavailable/" + id).then().statusCode(200);
    user("customer").post("/api/orders/" + id + "/cancel").then().statusCode(200).body("status",equalTo("CANCELLED"));
    given().delete(stubUrl + "/unavailable/" + id).then().statusCode(200);
    commands.deliver(id);
    var calls = given().get(stubUrl + "/calls").jsonPath().getList("$",String.class);
    assertTrue(Collections.frequency(calls, "/internal/catalog/release:" + id) >= 2);
    given().get("/internal/orders/business-metrics").then().statusCode(403);
  }

  private io.restassured.response.ValidatableResponse metrics() {
    return given().header("X-Internal-Auth",SECRET).get("/internal/orders/business-metrics").then().statusCode(200);
  }
}
