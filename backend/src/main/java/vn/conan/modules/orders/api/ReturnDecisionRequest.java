package vn.conan.modules.orders.api;

import jakarta.validation.constraints.Size;

public record ReturnDecisionRequest(
    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự.")
    String adminNote) {}
