package vn.conan.modules.catalog.api;

public record StockAdjustmentRequest(int delta, Integer price, Integer salePercent, Integer originalStock) {
  public StockAdjustmentRequest(int delta, Integer price) {
    this(delta, price, null, null);
  }

  public StockAdjustmentRequest(int delta, Integer price, Integer salePercent) {
    this(delta, price, salePercent, null);
  }
}
