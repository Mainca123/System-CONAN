package vn.conan.modules.catalog.domain;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class PricingPolicyTest {
  private static final Instant NOW = Instant.parse("2026-12-19T10:00:00Z");
  private static final PricingPolicy.BookScope SCOPE = new PricingPolicy.BookScope(1, "Trinh thám", "Gosho Aoyama");

  @Test
  void computesRegularPriceWithHalfUpRoundingAndDoesNotStackWithCampaign() {
    var campaign = campaign(1, DiscountType.PERCENT, "20", 10, List.of(new PricingPolicy.TargetSnapshot(PromotionTargetType.BOOK, "1")));
    // listPrice = 25000, salePercent = 10 -> regularPrice = 22500
    // campaign = 20% of 25000 = 20000 (computed on listPrice, NOT regularPrice 22500)
    PriceQuote quote = PricingPolicy.quote(1, 25000, 10, SCOPE, List.of(campaign), NOW);
    assertEquals(25000, quote.listPrice());
    assertEquals(22500, quote.regularPrice());
    assertEquals(20000, quote.effectivePrice());
    assertEquals(PriceQuote.Source.PROMOTION, quote.source());
    assertNotNull(quote.promotion());
    assertEquals(1, quote.promotion().campaignId());
  }

  @Test
  void rejectsCampaignExceedingMax90PercentWithoutClamping() {
    var over90 = campaign(1, DiscountType.PERCENT, "91", 100, List.of(new PricingPolicy.TargetSnapshot(PromotionTargetType.GENRE, "Trinh thám")));
    PriceQuote quote = PricingPolicy.quote(1, 100000, 10, SCOPE, List.of(over90), NOW);
    assertEquals(90000, quote.effectivePrice());
    assertEquals(PriceQuote.Source.SALE, quote.source());
    assertNull(quote.promotion());
  }

  @Test
  void ignoresCampaignNotBetterThanRegularPrice() {
    var worse = campaign(1, DiscountType.PERCENT, "10", 100, List.of(new PricingPolicy.TargetSnapshot(PromotionTargetType.AUTHOR, "Gosho Aoyama")));
    PriceQuote quote = PricingPolicy.quote(1, 100000, 20, SCOPE, List.of(worse), NOW);
    assertEquals(80000, quote.effectivePrice());
    assertEquals(PriceQuote.Source.SALE, quote.source());
    assertNull(quote.promotion());
  }

  @Test
  void tieBreaksByLowestPriceThenHighestPriorityThenSmallestId() {
    var c1 = campaign(10, DiscountType.FIXED_AMOUNT, "5000", 5, List.of(new PricingPolicy.TargetSnapshot(PromotionTargetType.BOOK, "1")));
    var c2 = campaign(5, DiscountType.FIXED_AMOUNT, "5000", 10, List.of(new PricingPolicy.TargetSnapshot(PromotionTargetType.BOOK, "1")));
    var c3 = campaign(3, DiscountType.FIXED_AMOUNT, "5000", 10, List.of(new PricingPolicy.TargetSnapshot(PromotionTargetType.BOOK, "1")));

    PriceQuote quote = PricingPolicy.quote(1, 25000, 0, SCOPE, List.of(c1, c2, c3), NOW);
    assertEquals(20000, quote.effectivePrice());
    assertEquals(3, quote.promotion().campaignId());
  }

  private static PricingPolicy.CampaignSnapshot campaign(
      int id, DiscountType type, String value, int priority, List<PricingPolicy.TargetSnapshot> targets) {
    return new PricingPolicy.CampaignSnapshot(
        id, 0, "Promo " + id, "", type, new BigDecimal(value),
        NOW.minusSeconds(3600), NOW.plusSeconds(3600), PromotionStatus.ACTIVE,
        priority, 100, 0, targets);
  }
}
