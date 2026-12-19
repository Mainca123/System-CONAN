package vn.conan;

import static org.junit.jupiter.api.Assertions.*;

import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.catalog.api.StockAdjustmentRequest;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.StockLogType;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.VoucherPreviewRequest;
import vn.conan.modules.orders.api.VoucherRequest;
import vn.conan.modules.orders.application.OrderService;
import vn.conan.modules.orders.application.VoucherService;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.VoucherDiscountType;
import vn.conan.modules.orders.domain.VoucherVisibility;

@QuarkusTest
class InventoryAndVoucherTest {
  @Inject CatalogService catalog;
  @Inject OrderService orders;
  @Inject VoucherService vouchers;

  @Test
  void reserveOnCheckoutExportOnShipAndRestoreOnCancelWithStockLogs() {
    int bookId = catalog.create(new BookRequest("Kho Hai Bước", "Conan", "InventoryTest", "Test")).id();
    int skuId = catalog.addVariant(bookId, new VariantRequest(1, "Bản chuẩn", 30000, 5)).variants().get(0).id();

    // 1. Place order -> reserves held=2, on_hand stays 5, available=3
    var order = orders.place("inv-buyer", "inv-key-1", new CheckoutRequest(
        "Người nhận", "123 Phố Huế, Hà Nội", "0900000002", "COD",
        List.of(new CheckoutRequest.Line(skuId, 2))));
    var afterReserve = catalog.detail(bookId).variants().get(0);
    assertEquals(5, afterReserve.onHand());
    assertEquals(2, afterReserve.held());
    assertEquals(3, afterReserve.available());

    // 2. Progress to SHIPPED -> deducts on_hand=3, releases held=0
    orders.progress(order.id(), "SHIPPED");
    var afterShip = catalog.detail(bookId).variants().get(0);
    assertEquals(3, afterShip.onHand());
    assertEquals(0, afterShip.held());
    assertEquals(3, afterShip.available());

    // 3. Cancel another unshipped order -> releases held and logs CANCEL_RESTORE
    var order2 = orders.place("inv-buyer", "inv-key-2", new CheckoutRequest(
        "Người nhận", "123 Phố Huế, Hà Nội", "0900000002", "COD",
        List.of(new CheckoutRequest.Line(skuId, 1))));
    assertEquals(2, catalog.detail(bookId).variants().get(0).available());

    var cancelled = orders.cancel("inv-buyer", order2.id());
    assertEquals(OrderStatus.CANCELLED, cancelled.status());
    // Idempotent second cancel
    assertEquals(OrderStatus.CANCELLED, orders.cancel("inv-buyer", order2.id()).status());

    var afterCancel = catalog.detail(bookId).variants().get(0);
    assertEquals(3, afterCancel.onHand());
    assertEquals(0, afterCancel.held());
    assertEquals(3, afterCancel.available());

    // 4. Optimistic stock adjustment rejects stale originalStock
    assertThrows(BusinessException.class, () -> catalog.adjustStock(
        skuId, new StockAdjustmentRequest(1, null, null, 999)));

    var logs = catalog.stockLogs(50).stream().filter(l -> l.skuId() == skuId).toList();
    assertTrue(logs.stream().anyMatch(l -> l.type() == StockLogType.RESERVE && l.quantity() == 0));
    assertTrue(logs.stream().anyMatch(l -> l.type() == StockLogType.EXPORT_ORDER && l.quantity() == -2));
    assertTrue(logs.stream().anyMatch(l -> l.type() == StockLogType.CANCEL_RESTORE));
  }

  @Test
  void voucherVisibilityCalculationAndIdempotentRefundOnCancel() {
    int bookId = catalog.create(new BookRequest("Conan Voucher", "Conan", "MangaVoucher", "Test")).id();
    int skuId = catalog.addVariant(bookId, new VariantRequest(1, "Bản chuẩn", 50000, 10)).variants().get(0).id();

    var claimRequired = vouchers.create(new VoucherRequest(
        "CLAIM20",
        VoucherDiscountType.PERCENT,
        new BigDecimal("20"),
        50000,
        15000L,
        Instant.now().minusSeconds(60),
        Instant.now().plusSeconds(3600),
        2,
        true,
        "MangaVoucher",
        1,
        VoucherVisibility.CLAIM_REQUIRED));

    var privateVoucher = vouchers.create(new VoucherRequest(
        "VIPSECRET",
        VoucherDiscountType.AMOUNT,
        new BigDecimal("10000"),
        0,
        null,
        Instant.now().minusSeconds(60),
        Instant.now().plusSeconds(3600),
        5,
        true,
        null,
        null,
        VoucherVisibility.PRIVATE));

    // Claiming PRIVATE voucher must return 404
    var notFound = assertThrows(BusinessException.class, () -> vouchers.claim("v-user", "VIPSECRET"));
    assertEquals(404, notFound.status());

    // Using CLAIM_REQUIRED before claiming fails
    assertThrows(BusinessException.class, () -> orders.place("v-user", "v-fail", new CheckoutRequest(
        "Khách", "123 Lê Lợi, Hà Nội", "0900000003", "COD",
        List.of(new CheckoutRequest.Line(skuId, 2)), null, "CLAIM20")));

    // Claim idempotently
    vouchers.claim("v-user", "CLAIM20");
    vouchers.claim("v-user", "CLAIM20");

    // Preview 2 * 50000 = 100000 -> 20% = 20000, capped at maxDiscountAmount = 15000 -> finalTotal = 85000
    var preview = vouchers.preview("v-user", new VoucherPreviewRequest(
        "CLAIM20", List.of(new CheckoutRequest.Line(skuId, 2))));
    assertTrue(preview.valid());
    assertEquals(100000L, preview.subtotal());
    assertEquals(15000L, preview.discount());
    assertEquals(85000L, preview.finalTotal());

    // Place order with CLAIM20
    var order = orders.place("v-user", "v-key-1", new CheckoutRequest(
        "Khách", "123 Lê Lợi, Hà Nội", "0900000003", "COD",
        List.of(new CheckoutRequest.Line(skuId, 2)), null, "CLAIM20"));
    assertEquals(85000L, order.total());
    assertEquals(15000L, order.discountTotal());
    assertEquals("CLAIM20", order.voucherCode());

    // Quantity decremented from 2 -> 1
    assertEquals(1, vouchers.adminList().stream()
        .filter(v -> v.id() == claimRequired.id()).findFirst().orElseThrow().quantity());

    // Cancel order twice -> voucher quantity refunded once (1 -> 2)
    orders.cancel("v-user", order.id());
    orders.cancel("v-user", order.id());
    assertEquals(2, vouchers.adminList().stream()
        .filter(v -> v.id() == claimRequired.id()).findFirst().orElseThrow().quantity());

    // Distribute PRIVATE voucher to v-user and verify wallet includes it
    vouchers.distribute(privateVoucher.id(), "v-user");
    assertTrue(vouchers.wallet("v-user").stream().anyMatch(v -> "VIPSECRET".equals(v.code()) && Boolean.TRUE.equals(v.owned())));
  }
}
