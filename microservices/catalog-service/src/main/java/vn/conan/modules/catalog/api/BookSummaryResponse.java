package vn.conan.modules.catalog.api;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record BookSummaryResponse(
    int id, String title, String author, String genre, String description, boolean active,
    Integer price, long available, Integer listPrice, Integer salePercent, String promotionName,
    String coverUrl) {

  public BookSummaryResponse(
      int id, String title, String author, String genre, String description, boolean active,
      Integer price, long available, Integer listPrice, Integer salePercent, String promotionName) {
    this(id, title, author, genre, description, active, price, available, listPrice, salePercent,
        promotionName, null);
  }

  public BookSummaryResponse(
      int id, String title, String author, String genre, String description, boolean active,
      Integer price, long available) {
    this(id, title, author, genre, description, active, price, available, null, null, null);
  }
}
