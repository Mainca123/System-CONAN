package vn.conan;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.address.api.AddressDetails;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.accounts.api.ProfileRequest;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.orders.api.OrderResponse;
import vn.conan.modules.accounts.application.AccountService;
import vn.conan.modules.address.application.AddressService;
import vn.conan.modules.assistant.application.AssistantService;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.orders.application.OrderService;

@QuarkusTest
class BookshopTest {
  @Inject DataSource datasource;
  @Inject ObjectMapper json;
  @Inject CatalogService catalog;
  @Inject OrderService orders;
  @Inject AssistantService assistant;
  @Inject AccountService accounts;
  @Inject AddressService addresses;

  @TestHTTPResource("/api/catalog/1")
  URI bookUri;

  @BeforeEach
  void guardTestDatabase() throws Exception {
    try (var connection = datasource.getConnection()) {
      assertTrue(connection.getMetaData().getURL().startsWith("jdbc:h2:mem:conan-test"),
          "Integration tests require the isolated H2 test datastore");
    }
  }

  @Test
  void readsSeededCatalogThroughRest() throws Exception {
    var request = HttpRequest.newBuilder(bookUri).GET().build();
    var response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    assertEquals(200, response.statusCode());
    var book = json.readTree(response.body());
    assertEquals(1, book.path("id").asInt());
    assertTrue(book.path("variants").get(0).has("on_hand"));
  }

  @Test
  void concurrentCheckoutPreservesStockAndIdempotency() throws Exception {
    int bookId = catalog.create(new BookRequest("Kiểm thử tồn kho", "Conan", "Test", "Kho thử")).id();
    int sku = catalog.addVariant(bookId, new VariantRequest(1, "Test", 20000, 1)).variants().get(0).id();
    var request = checkout(sku);
    var results = placeTogether("last-copy", request, request);
    assertEquals(Set.of(OrderStatus.CONFIRMED, OrderStatus.OUT_OF_STOCK),
        Set.copyOf(results.stream().map(OrderResponse::status).toList()));
    assertEquals(results.get(0).id(), orders.place("last-copy-first", "key", request).id());
    assertEquals(0, catalog.detail(bookId).variants().get(0).available());
  }

  @Test
  void checkoutsWithInterleavedSkusUseAConsistentBookLockOrder() throws Exception {
    int a = catalog.create(new BookRequest("Bộ A", "Conan", "Test", "Kho A")).id();
    int b = catalog.create(new BookRequest("Bộ B", "Conan", "Test", "Kho B")).id();
    int a1 = addSku(a, 1);
    int b1 = addSku(b, 1);
    int a2 = addSku(a, 2);
    int b2 = addSku(b, 2);
    var results = placeTogether("interleaved", checkout(a1, b2), checkout(b1, a2));
    assertEquals(List.of(OrderStatus.CONFIRMED, OrderStatus.CONFIRMED),
        results.stream().map(OrderResponse::status).toList());
  }

  @Test
  void stockQuestionsClarifyMissingTitlesAndRecognizePaddedVolumeNumbers() {
    assertEquals("clarify", assistant.ask("test-assistant", "Giá tập 2 là bao nhiêu?").mode());
    var exact = assistant.ask("test-assistant", "Giá tập 01 của Thư viện lúc không giờ?");
    assertEquals("live", exact.mode());
    assertTrue(exact.answer().contains("Tập 1"));
    assertFalse(exact.answer().contains("Tập 2"));
  }

  @Test
  void addressDirectoryUsesCurrentCodesAndRejectsMismatchedParents() {
    assertEquals(34, addresses.provinces().size());
    assertEquals(3321, addresses.provinces().stream().mapToInt(province -> addresses.wards(province.code()).size()).sum());
    assertEquals("Thành phố Bắc Ninh", addresses.provinces().stream()
        .filter(province -> "24".equals(province.code())).findFirst().orElseThrow().name());
    var error = assertThrows(BusinessException.class, () ->
        addresses.resolve(new AddressDetails("79", "00004", "Tổ dân phố 1", "12 phố A")));
    assertEquals(400, error.status());
  }

  @Test
  void structuredProfilesRoundTripAndCheckoutTakesAnAddressSnapshot() {
    String buyer = "address-checkout";
    accounts.save(buyer, new ProfileRequest("Bạn đọc", "0900000000", "Địa chỉ lưu theo mẫu cũ"));
    var legacy = QuarkusTransaction.requiringNew().call(() -> accounts.get(buyer, ""));
    assertEquals("Địa chỉ lưu theo mẫu cũ", legacy.address());
    assertNull(legacy.addressDetails());

    var details = new AddressDetails("01", "00004", " Tổ dân phố 1 ", " 12 phố A ");
    var updated = accounts.save(buyer, new ProfileRequest("Bạn đọc", "0900000000", null, details));
    assertEquals("12 phố A, Tổ dân phố 1, Phường Ba Đình, Thành phố Hà Nội", updated.address());
    assertEquals(new AddressDetails("01", "00004", "Tổ dân phố 1", "12 phố A"), updated.addressDetails());
    assertEquals(updated, QuarkusTransaction.requiringNew().call(() -> accounts.get(buyer, "")));

    var request = new CheckoutRequest("Bạn đọc", null, "0900000000", "COD",
        List.of(new CheckoutRequest.Line(1, 1)), details);
    var order = orders.place(buyer, "address-snapshot", request);
    accounts.save(buyer, new ProfileRequest("Bạn đọc", "0900000000", "Địa chỉ khác"));
    assertEquals(updated.address(), orders.get(buyer, order.id()).address());
  }

  private int addSku(int book, int volume) {
    return catalog.addVariant(book, new VariantRequest(volume, "Test", 20000, 1)).variants().stream()
        .filter(variant -> variant.volume() == volume).findFirst().orElseThrow().id();
  }

  private CheckoutRequest checkout(int... skus) {
    return new CheckoutRequest("Người nhận", "Địa chỉ kiểm thử", "0900000000", "COD",
        java.util.Arrays.stream(skus).mapToObj(sku -> new CheckoutRequest.Line(sku, 1)).toList());
  }

  private List<OrderResponse> placeTogether(String test, CheckoutRequest left, CheckoutRequest right)
      throws Exception {
    var start = new CountDownLatch(1);
    var pool = Executors.newFixedThreadPool(2);
    try {
      var first = pool.submit(() -> {
        start.await();
        return orders.place(test + "-first", "key", left);
      });
      var second = pool.submit(() -> {
        start.await();
        return orders.place(test + "-second", "key", right);
      });
      start.countDown();
      return List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS));
    } finally {
      pool.shutdownNow();
    }
  }
}
