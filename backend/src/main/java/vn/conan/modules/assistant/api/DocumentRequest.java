package vn.conan.modules.assistant.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DocumentRequest(
    @NotBlank(message = "Vui lòng nhập tiêu đề tài liệu.")
    @Size(max = 180, message = "Tiêu đề tối đa 180 ký tự.")
    String title,
    @NotBlank(message = "Vui lòng nhập nguồn tài liệu.")
    @Size(max = 240, message = "Nguồn tối đa 240 ký tự.")
    String source,
    @NotBlank(message = "Vui lòng nhập nội dung tài liệu.")
    @Size(max = 12000, message = "Nội dung tối đa 12000 ký tự.")
    String body) {}
