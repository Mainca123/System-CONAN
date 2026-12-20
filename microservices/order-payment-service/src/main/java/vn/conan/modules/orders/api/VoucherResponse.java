package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import vn.conan.modules.orders.domain.VoucherDiscountType;
import vn.conan.modules.orders.domain.VoucherVisibility;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VoucherResponse(
    int id,
    String code,
    VoucherDiscountType discountType,
    BigDecimal discountValue,
    long minOrderValue,
    Long maxDiscountAmount,
    Instant startDate,
    Instant endDate,
    int quantity,
    boolean active,
    String applicableGenre,
    Integer usageLimitPerUser,
    VoucherVisibility visibility,
    Boolean owned) {}
