package vn.conan.common.internal;

import java.util.List;

public record CatalogBook(int id, String title, String author, String genre, String description, Integer minPrice,
    Integer maxPrice, Integer minEffectivePrice, boolean hasPromotion, List<Variant> variants) {
  public record Variant(int id, int volume, String format, int price, int effectivePrice, int salePercent,
      int discountAmount, String promotionName, int stock, int reserved, int available) {}
}
