package vn.conan.modules.orders.api;

import jakarta.validation.constraints.NotBlank;

public record DistributeVoucherRequest(
    @NotBlank(message = "Vui lòng nhập mã hoặc ID người dùng nhận voucher.")
    String owner) {}
