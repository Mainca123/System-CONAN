package vn.conan.modules.orders.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReturnRequestDto(
    @NotBlank(message = "Vui lòng nhập mã đơn hàng.")
    String orderId,
    @NotBlank(message = "Vui lòng nhập lý do hoàn trả.")
    @Size(max = 1000, message = "Lý do hoàn trả tối đa 1000 ký tự.")
    String reason) {}
