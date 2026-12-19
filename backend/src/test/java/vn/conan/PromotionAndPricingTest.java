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
import vn.conan.modules.catalog.domain.PromotionEffectiveStatus;
import vn.conan.modules.catalog.domain.PromotionTargetType;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.application.OrderService;
import vn.conan.modules.orders.domain.OrderStatus;

@QuarkusTest
class PromotionAndPricingTest {
  @Inject CatalogService catalog;
  @Inject PromotionService promotions;
  @Inject OrderService orders;

  @Test
  void promotionAppliesEffectivePriceToCatalogAndOrdersAndConsumesOneUsePerOrder() {
    int bookId = catalog.create(new BookRequest("Conan Khuyến Mãi", "Gosho Aoyama", "PromoTest", "Test")).id();
    int skuId = catalog.addVariant(bookId, new VariantRequest(1, "Bản thường", 50000, 5, 10)).variants().get(0).id();

    // Without active promotion, regularPrice = 50000 - 10% = 45000
    var beforePromo = catalog.detail(bookId).variants().get(0);
    assertEquals(45000, beforePromo.price());
    assertEquals(50000, beforePromo.listPrice());
    assertEquals(10, beforePromo.salePercent());

    var created = promotions.create(new PromotionRequest(
        "Giảm 30% Conan",
        "Chiến dịch test",
        DiscountType.PERCENT,
        new BigDecimal("30"),
        Instant.now().minusSeconds(60),
        Instant.now().plusSeconds(3600),
        10,
        1,
        null,
        List.of(new PromotionTargetDto(PromotionTargetType.BOOK, String.valueOf(bookId)))));
    assertEquals(PromotionEffectiveStatus.DRAFT, created.effectiveStatus());

    var active = promotions.activate(created.id());
    assertEquals(PromotionEffectiveStatus.ACTIVE, active.effectiveStatus());

    // With active promotion: 30% off listPrice 50000 = 35000 (no stacking with 10% salePercent)
    var withPromo = catalog.detail(bookId).variants().get(0);
    assertEquals(35000, withPromo.price());
    assertEquals(50000, withPromo.listPrice());
    assertEquals(45000, withPromo.regularPrice());
    assertNotNull(withPromo.promotion());
    assertEquals(created.id(), withPromo.promotion().campaignId());

    // Order with qty=2 should still consume only 1 campaign use and charge 2 * 35000 = 70000
    var order = orders.place("promo-buyer", "promo-key-1", new CheckoutRequest(
        "Khách Promo", "123 Lê Lợi, Hà Nội", "0900000001", "COD",
        List.of(new CheckoutRequest.Line(skuId, 2))));
    assertEquals(OrderStatus.CONFIRMED, order.status());
    assertEquals(70000L, order.total());
    assertEquals(35000, order.items().get(0).price());
    assertEquals(created.id(), order.items().get(0).promotionId());

    // Campaign usageLimit=1 is now EXHAUSTED, so next order reverts to regularPrice 45000
    var afterExhausted = catalog.detail(bookId).variants().get(0);
    assertEquals(45000, afterExhausted.price());
    assertNull(afterExhausted.promotion());

    var order2 = orders.place("promo-buyer", "promo-key-2", new CheckoutRequest(
        "Khách Promo", "123 Lê Lợi, Hà Nội", "0900000001", "COD",
        List.of(new CheckoutRequest.Line(skuId, 1))));
    assertEquals(45000L, order2.total());
    assertNull(order2.items().get(0).promotionId());
  }

  @Test
  void rejectMixedTargetTypesAndActiveEdit() {
    int bookId = catalog.create(new BookRequest("Conan Target", "Gosho Aoyama", "TargetTest", "Test")).id();
    var mixed = new PromotionRequest(
        "Mixed", "", DiscountType.FIXED_AMOUNT, new BigDecimal("5000"),
        Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600),
        1, 10, null,
        List.of(
            new PromotionTargetDto(PromotionTargetType.BOOK, String.valueOf(bookId)),
            new PromotionTargetDto(PromotionTargetType.GENRE, "TargetTest")));
    assertThrows(BusinessException.class, () -> promotions.create(mixed));
  }
}
