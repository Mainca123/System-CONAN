package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VoucherPreviewResponse(
    String code,
    long subtotal,
    long discount,
    long finalTotal,
    boolean valid,
    String message) {}
