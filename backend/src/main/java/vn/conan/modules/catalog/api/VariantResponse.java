package vn.conan.modules.catalog.api;

import com.fasterxml.jackson.annotation.JsonProperty;

public record VariantResponse(
    int id, int volume, String edition, int price, @JsonProperty("on_hand") int onHand,
    int held, int available) {}
