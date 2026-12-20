package vn.conan.common.internal;

import java.util.List;

public record CatalogSummaryResponse(long totalBooks, long totalSkus, long outOfStockSkus, long lowStockSkus,
    long activePromotions, List<LowStockItem> lowStockItems) {
  public record LowStockItem(int bookId, int skuId, String title, String format, int available) {}
}
