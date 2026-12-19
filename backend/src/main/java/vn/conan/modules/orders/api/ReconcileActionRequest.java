package vn.conan.modules.orders.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReconcileActionRequest(
    @NotBlank(message = "Vui lòng chọn hành động đối soát.")
    String action,
    @Size(max = 300, message = "Ghi chú tối đa 300 ký tự.")
    String note) {}
