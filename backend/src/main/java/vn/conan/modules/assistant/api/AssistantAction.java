package vn.conan.modules.assistant.api;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record AssistantAction(
    String type,
    String query,
    String genre,
    Integer bookId,
    String bookTitle,
    Integer variantId,
    Integer volume,
    String edition,
    Integer price,
    Integer available,
    Integer quantity) {

  public static AssistantAction search(String query, String genre) {
    return new AssistantAction("SEARCH", query, genre, null, null, null, null, null, null, null, null);
  }

  public static AssistantAction openBook(int bookId, String bookTitle) {
    return new AssistantAction("OPEN_BOOK", null, null, bookId, bookTitle, null, null, null, null, null, null);
  }

  public static AssistantAction addToCart(
      int bookId, String bookTitle, int variantId, int volume, String edition, int price, int available, int quantity) {
    return new AssistantAction(
        "ADD_TO_CART", null, null, bookId, bookTitle, variantId, volume, edition, price, available, quantity);
  }

  public static AssistantAction openCart() {
    return new AssistantAction("OPEN_CART", null, null, null, null, null, null, null, null, null, null);
  }
}
