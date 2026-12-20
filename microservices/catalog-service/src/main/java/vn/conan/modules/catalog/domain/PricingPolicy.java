package vn.conan.modules.catalog.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Pure domain pricing policy: no stacking, max 90% discount cap, 1 VND HALF_UP rounding,
 * and deterministic campaign tie-breaking (lowest price -> highest priority -> smallest id).
 */
public final class PricingPolicy {
  public static final ZoneId PROMOTION_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
  public static final int MAX_DISCOUNT_PERCENT = 90;
  private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
  private static final BigDecimal MIN_PRICE_RATIO = new BigDecimal("0.10");

  public record BookScope(int bookId, String genre, String author) {}

  public record TargetSnapshot(PromotionTargetType type, String value) {
    public boolean matches(BookScope scope) {
      if (scope == null || type == null || value == null) return false;
      return switch (type) {
        case BOOK -> value.equals(String.valueOf(scope.bookId()));
        case GENRE -> scope.genre() != null
            && value.strip().toLowerCase(Locale.ROOT).equals(scope.genre().strip().toLowerCase(Locale.ROOT));
        case AUTHOR -> scope.author() != null
            && value.strip().toLowerCase(Locale.ROOT).equals(scope.author().strip().toLowerCase(Locale.ROOT));
      };
    }
  }

  public record CampaignSnapshot(
      int id,
      int version,
      String name,
      String description,
      DiscountType discountType,
      BigDecimal discountValue,
      Instant startAt,
      Instant endAt,
      PromotionStatus status,
      int priority,
      Integer usageLimit,
      int usedCount,
      List<TargetSnapshot> targets) {

    public boolean isRunningAt(Instant now) {
      return PromotionEffectiveStatus.evaluate(status, startAt, endAt, usedCount, usageLimit, now)
          == PromotionEffectiveStatus.ACTIVE;
    }

    public boolean covers(BookScope scope) {
      if (targets == null || targets.isEmpty()) return false;
      for (TargetSnapshot target : targets) {
        if (target.matches(scope)) return true;
      }
      return false;
    }
  }

  private record Candidate(int price, CampaignSnapshot campaign) {}

  private PricingPolicy() {}

  public static int computeRegularPrice(int listPrice, int salePercent) {
    if (listPrice <= 0) return 0;
    if (salePercent <= 0) return listPrice;
    int clampedSale = Math.min(MAX_DISCOUNT_PERCENT, salePercent);
    BigDecimal list = BigDecimal.valueOf(listPrice);
    BigDecimal discount = list.multiply(BigDecimal.valueOf(clampedSale))
        .divide(HUNDRED, 2, RoundingMode.HALF_UP);
    return list.subtract(discount).setScale(0, RoundingMode.HALF_UP).intValueExact();
  }

  public static PriceQuote quote(
      int skuId,
      int listPrice,
      int salePercent,
      BookScope scope,
      List<CampaignSnapshot> campaigns,
      Instant now) {
    int regularPrice = computeRegularPrice(listPrice, salePercent);
    if (listPrice <= 0 || campaigns == null || campaigns.isEmpty()) {
      return new PriceQuote(
          skuId, listPrice, regularPrice, regularPrice,
          regularPrice < listPrice ? PriceQuote.Source.SALE : PriceQuote.Source.LIST,
          null);
    }

    BigDecimal listBd = BigDecimal.valueOf(listPrice);
    BigDecimal minAllowedRaw = listBd.multiply(MIN_PRICE_RATIO);

    Candidate best = null;
    Comparator<Candidate> tieBreaker = Comparator
        .comparingInt(Candidate::price)
        .thenComparing(Comparator.comparingInt((Candidate c) -> c.campaign().priority()).reversed())
        .thenComparingInt(c -> c.campaign().id());

    for (CampaignSnapshot campaign : campaigns) {
      if (campaign == null || !campaign.isRunningAt(now) || !campaign.covers(scope)) {
        continue;
      }
      BigDecimal discount = switch (campaign.discountType()) {
        case PERCENT -> listBd.multiply(campaign.discountValue()).divide(HUNDRED, 4, RoundingMode.HALF_UP);
        case FIXED_AMOUNT -> campaign.discountValue();
      };
      BigDecimal raw = listBd.subtract(discount);
      int rounded = raw.setScale(0, RoundingMode.HALF_UP).intValue();

      // Enforce 90% max discount cap without clamping: reject if <= 0 or < 10% of listPrice.
      if (rounded <= 0 || raw.compareTo(minAllowedRaw) < 0) {
        continue;
      }
      // Must be strictly better than regularPrice.
      if (rounded >= regularPrice) {
        continue;
      }
      Candidate candidate = new Candidate(rounded, campaign);
      if (best == null || tieBreaker.compare(candidate, best) < 0) {
        best = candidate;
      }
    }

    if (best == null) {
      return new PriceQuote(
          skuId, listPrice, regularPrice, regularPrice,
          regularPrice < listPrice ? PriceQuote.Source.SALE : PriceQuote.Source.LIST,
          null);
    }

    CampaignSnapshot winner = best.campaign();
    return new PriceQuote(
        skuId,
        listPrice,
        regularPrice,
        best.price(),
        PriceQuote.Source.PROMOTION,
        new PriceQuote.AppliedPromotion(
            winner.id(),
            winner.version(),
            winner.name(),
            winner.description(),
            winner.endAt()));
  }
}
