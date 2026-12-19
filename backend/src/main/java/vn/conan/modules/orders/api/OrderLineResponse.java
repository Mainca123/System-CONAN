package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record OrderLineResponse(
    int sku,
    int qty,
    Integer price,
    String title,
    Integer volume,
    String edition,
    Integer listPrice,
    Integer regularPrice,
    Integer promotionId) {

  public OrderLineResponse(int sku, int qty, Integer price, String title, Integer volume, String edition) {
    this(sku, qty, price, title, volume, edition, null, null, null);
  }
}
