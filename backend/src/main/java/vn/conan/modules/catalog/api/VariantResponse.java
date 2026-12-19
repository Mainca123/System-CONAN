package vn.conan.modules.catalog.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import vn.conan.modules.catalog.domain.PriceQuote;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VariantResponse(
    int id, int volume, String edition, int price, @JsonProperty("on_hand") int onHand,
    int held, int available,
    Integer listPrice, Integer regularPrice, Integer salePercent, Integer savingsPercent,
    PriceQuote.AppliedPromotion promotion) {

  public VariantResponse(
      int id, int volume, String edition, int price, int onHand, int held, int available) {
    this(id, volume, edition, price, onHand, held, available, null, null, null, null, null);
  }
}
