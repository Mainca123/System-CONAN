package vn.conan.modules.orders.api;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import vn.conan.modules.orders.domain.VoucherDiscountType;
import vn.conan.modules.orders.domain.VoucherVisibility;

public record VoucherRequest(
    @NotBlank(message = "Vui lòng nhập mã giảm giá.")
    @Size(max = 50, message = "Mã giảm giá tối đa 50 ký tự.")
    String code,
    @NotNull(message = "Vui lòng chọn loại giảm giá.")
    VoucherDiscountType discountType,
    @NotNull(message = "Vui lòng nhập giá trị giảm.")
    @DecimalMin(value = "0.01", message = "Giá trị giảm phải lớn hơn 0.")
    BigDecimal discountValue,
    @Min(value = 0, message = "Giá trị đơn tối thiểu không được âm.")
    long minOrderValue,
    Long maxDiscountAmount,
    @NotNull(message = "Vui lòng chọn ngày bắt đầu.")
    Instant startDate,
    @NotNull(message = "Vui lòng chọn ngày kết thúc.")
    Instant endDate,
    @Min(value = 0, message = "Số lượt không được âm.")
    int quantity,
    boolean active,
    @Size(max = 80, message = "Thể loại áp dụng tối đa 80 ký tự.")
    String applicableGenre,
    @Min(value = 1, message = "Giới hạn mỗi người dùng tối thiểu là 1.")
    Integer usageLimitPerUser,
    @NotNull(message = "Vui lòng chọn phạm vi hiển thị.")
    VoucherVisibility visibility) {}
