package vn.conan.modules.catalog.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.conan.modules.catalog.domain.PromotionTargetType;

public record PromotionTargetDto(
    @NotNull(message = "Vui lòng chọn loại đối tượng áp dụng.")
    PromotionTargetType targetType,
    @NotBlank(message = "Vui lòng nhập giá trị đối tượng áp dụng.")
    @Size(max = 150, message = "Giá trị đối tượng tối đa 150 ký tự.")
    String targetValue) {}
