package vn.conan.modules.orders.api;

import java.util.List;

public record VoucherPreviewRequest(
    String code,
    List<CheckoutRequest.Line> items) {}
