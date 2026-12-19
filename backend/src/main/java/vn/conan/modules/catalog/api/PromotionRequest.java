package vn.conan.modules.catalog.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import vn.conan.modules.catalog.domain.DiscountType;

public record PromotionRequest(
    @NotBlank(message = "Vui lòng nhập tên chiến dịch.")
    @Size(max = 150, message = "Tên chiến dịch tối đa 150 ký tự.")
    String name,
    @Size(max = 500, message = "Mô tả tối đa 500 ký tự.")
    String description,
    @NotNull(message = "Vui lòng chọn loại giảm giá.")
    DiscountType discountType,
    @NotNull(message = "Vui lòng nhập giá trị giảm.")
    @DecimalMin(value = "0.01", message = "Giá trị giảm phải lớn hơn 0.")
    BigDecimal discountValue,
    @NotNull(message = "Vui lòng chọn thời gian bắt đầu.")
    Instant startAt,
    @NotNull(message = "Vui lòng chọn thời gian kết thúc.")
    Instant endAt,
    @Min(value = 0, message = "Độ ưu tiên từ 0 đến 1000.")
    @Max(value = 1000, message = "Độ ưu tiên từ 0 đến 1000.")
    int priority,
    @Min(value = 1, message = "Giới hạn lượt dùng tối thiểu là 1.")
    @Max(value = 1000000, message = "Giới hạn lượt dùng tối đa 1.000.000.")
    Integer usageLimit,
    Integer version,
    @NotEmpty(message = "Vui lòng chọn ít nhất 1 đối tượng áp dụng.")
    @Size(max = 500, message = "Tối đa 500 đối tượng cho mỗi chiến dịch.")
    List<@Valid PromotionTargetDto> targets) {}
