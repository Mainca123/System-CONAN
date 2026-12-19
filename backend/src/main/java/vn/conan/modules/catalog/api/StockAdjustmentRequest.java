package vn.conan.modules.catalog.api;

public record StockAdjustmentRequest(int delta, Integer price, Integer salePercent) {
  public StockAdjustmentRequest(int delta, Integer price) {
    this(delta, price, null);
  }
}
