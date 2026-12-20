package vn.conan.modules.catalog.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record PriceQuote(
    int skuId,
    int listPrice,
    int regularPrice,
    int effectivePrice,
    Source source,
    AppliedPromotion promotion) {

  public enum Source {
    LIST,
    SALE,
    PROMOTION
  }

  public record AppliedPromotion(
      int campaignId,
      int version,
      String name,
      String description,
      Instant endAt) {}

  public int savings() {
    return Math.max(0, listPrice - effectivePrice);
  }

  public int promotionDiscount() {
    return Math.max(0, regularPrice - effectivePrice);
  }

  public int savingsPercent() {
    if (listPrice <= 0 || effectivePrice >= listPrice) return 0;
    return (int) (((long) (listPrice - effectivePrice) * 100L) / listPrice);
  }
}
