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
import vn.conan.modules.catalog.api.PromotionRequest;
import vn.conan.modules.catalog.api.PromotionTargetDto;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.application.PromotionService;
import vn.conan.modules.catalog.domain.DiscountType;
import vn.conan.modules.catalog.domain.PromotionTargetType;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.ReconcileActionRequest;
import vn.conan.modules.orders.api.ReturnDecisionRequest;
import vn.conan.modules.orders.api.ReturnRequestDto;
import vn.conan.modules.orders.application.CheckoutSnapshotService;
import vn.conan.modules.orders.application.OrderService;
import vn.conan.modules.orders.application.PaymentReconciliationService;
import vn.conan.modules.orders.application.ReturnRequestService;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.PaymentReconciliation;
import vn.conan.modules.orders.domain.PaymentStatus;
import vn.conan.modules.orders.domain.ReturnStatus;

@QuarkusTest
class OrdersReturnsAndPaymentsTest {
  @Inject CatalogService catalog;
  @Inject PromotionService promotions;
  @Inject OrderService orders;
  @Inject CheckoutSnapshotService snapshots;
  @Inject ReturnRequestService returns;
  @Inject PaymentReconciliationService reconciliation;

  @Test
  void checkoutSnapshotDetectsPriceChangeBeforeOrderPlacement() {
    int bookId = catalog.create(new BookRequest("Snapshot Book", "Conan", "SnapTest", "Test")).id();
    int skuId = catalog.addVariant(bookId, new VariantRequest(1, "Bản chuẩn", 40000, 5)).variants().get(0).id();

    var snap = snapshots.create("snap-user", List.of(new CheckoutRequest.Line(skuId, 1)));
    assertEquals(40000L, snap.subtotal());

    // Activate a 20% promo -> effectivePrice drops from 40000 to 32000
    var promo = promotions.create(new PromotionRequest(
        "Snap Promo", "", DiscountType.PERCENT, new BigDecimal("20"),
        Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600),
        10, 5, null, List.of(new PromotionTargetDto(PromotionTargetType.BOOK, String.valueOf(bookId)))));
    promotions.activate(promo.id());

    var req = new CheckoutRequest(
        "Khách", "123 Phố Huế, Hà Nội", "0900000004", "COD",
        List.of(new CheckoutRequest.Line(skuId, 1)), null, null, snap.token(), null);

    var mismatch = assertThrows(BusinessException.class, () -> orders.place("snap-user", "snap-key-1", req));
    assertEquals(409, mismatch.status());
    assertTrue(mismatch.getMessage().contains("CHECKOUT_SNAPSHOT_MISMATCH"));
  }

  @Test
  void returnRequestApproveRestoresPhysicalStockAndRefunds() {
    int bookId = catalog.create(new BookRequest("Return Book", "Conan", "ReturnTest", "Test")).id();
    int skuId = catalog.addVariant(bookId, new VariantRequest(1, "Bản chuẩn", 30000, 4)).variants().get(0).id();

    var order = orders.place("ret-buyer", "ret-key-1", new CheckoutRequest(
        "Khách", "123 Phố Huế, Hà Nội", "0900000005", "ONLINE",
        List.of(new CheckoutRequest.Line(skuId, 2))));
    orders.progress(order.id(), "SHIPPED");
    orders.progress(order.id(), "DELIVERED");
    assertEquals(2, catalog.detail(bookId).variants().get(0).onHand());

    var req = returns.create("ret-buyer", new ReturnRequestDto(order.id(), "Sách bị rách bìa"));
    assertEquals(ReturnStatus.PENDING, req.status());
    assertEquals(OrderStatus.RETURN_REQUESTED, orders.get("ret-buyer", order.id()).status());

    var approved = returns.approve(req.id(), new ReturnDecisionRequest("Đã nhận lại sách"), "admin");
    assertEquals(ReturnStatus.APPROVED, approved.status());
    assertEquals(OrderStatus.RETURNED, orders.get("ret-buyer", order.id()).status());
    // Physical stock restored from 2 -> 4
    assertEquals(4, catalog.detail(bookId).variants().get(0).onHand());

    var refunded = returns.markRefunded(req.id(), new ReturnDecisionRequest("Đã CK hoàn tiền"), "admin");
    assertEquals(ReturnStatus.COMPLETED, refunded.status());
    assertEquals(OrderStatus.REFUNDED, orders.get("ret-buyer", order.id()).status());
  }

  @Test
  void sepayWebhookHandlesUnderpaidThenPaidAndDeduplicates() {
    int bookId = catalog.create(new BookRequest("Sepay Book", "Conan", "SepayTest", "Test")).id();
    int skuId = catalog.addVariant(bookId, new VariantRequest(1, "Bản chuẩn", 50000, 5)).variants().get(0).id();

    var order = orders.place("sepay-buyer", "sepay-key-1", new CheckoutRequest(
        "Khách", "123 Phố Huế, Hà Nội", "0900000006", "ONLINE",
        List.of(new CheckoutRequest.Line(skuId, 2)), null, null, null, Boolean.TRUE));
    assertEquals(OrderStatus.PENDING, order.status());
    assertNotNull(order.orderCode());
    assertNotNull(order.paymentDeadline());

    // 1. Underpaid 60,000 / 100,000
    String body1 = String.format(
        "{\"id\":\"TXN-1001\",\"transferType\":\"in\",\"transferAmount\":60000,\"content\":\"TT %s\"}",
        order.orderCode());
    var res1 = reconciliation.handleSepayWebhook(null, null, body1);
    assertEquals("UNDERPAID", res1.outcome());
    assertEquals(60000L, res1.receivedTotal());
    assertEquals(OrderStatus.PENDING, orders.get("sepay-buyer", order.id()).status());

    // Duplicate TXN-1001
    var dup = reconciliation.handleSepayWebhook(null, null, body1);
    assertEquals("DUPLICATE", dup.outcome());

    // 2. Top up remaining 40,000 -> total 100,000 -> PAID & CONFIRMED
    String body2 = String.format(
        "{\"id\":\"TXN-1002\",\"transferType\":\"in\",\"transferAmount\":40000,\"orderCode\":\"%s\"}",
        order.orderCode());
    var res2 = reconciliation.handleSepayWebhook(null, null, body2);
    assertEquals("PAID", res2.outcome());
    assertEquals(100000L, res2.receivedTotal());
    assertEquals(OrderStatus.CONFIRMED, orders.get("sepay-buyer", order.id()).status());

    var item = reconciliation.listReconciliation().stream()
        .filter(r -> r.orderId().equals(order.id())).findFirst().orElseThrow();
    assertEquals(PaymentStatus.PAID, item.paymentStatus());
    assertEquals(PaymentReconciliation.State.SETTLED, item.reconciliationState());

    // 3. Extra transfer after PAID -> EXTRA_AFTER_PAID, then admin can inspect
    String body3 = String.format(
        "{\"id\":\"TXN-1003\",\"transferType\":\"in\",\"transferAmount\":10000,\"orderCode\":\"%s\"}",
        order.orderCode());
    var res3 = reconciliation.handleSepayWebhook(null, null, body3);
    assertEquals("EXTRA_AFTER_PAID", res3.outcome());
    assertThrows(BusinessException.class, () -> reconciliation.reconcile(
        order.id(), new ReconcileActionRequest("ACCEPT", "test"), "staff", false));
  }
}
