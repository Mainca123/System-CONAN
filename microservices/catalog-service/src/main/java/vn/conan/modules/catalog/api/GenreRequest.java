package vn.conan.modules.catalog.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GenreRequest(
    @NotBlank(message = "Vui lòng nhập tên thể loại.")
    @Size(max = 80, message = "Tên thể loại tối đa 80 ký tự.")
    String name,
    @Size(max = 300, message = "Mô tả thể loại tối đa 300 ký tự.")
    String description) {}
