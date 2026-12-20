package vn.conan.modules.catalog.api;

import com.fasterxml.jackson.annotation.JsonProperty;

public record StockResponse(
    int id, @JsonProperty("on_hand") int onHand, int held, int available) {}
