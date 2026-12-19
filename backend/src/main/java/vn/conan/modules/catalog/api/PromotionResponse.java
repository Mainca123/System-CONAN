package vn.conan.modules.catalog.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import vn.conan.modules.catalog.domain.DiscountType;
import vn.conan.modules.catalog.domain.PromotionEffectiveStatus;
import vn.conan.modules.catalog.domain.PromotionStatus;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record PromotionResponse(
    int id,
    String name,
    String description,
    DiscountType discountType,
    BigDecimal discountValue,
    Instant startAt,
    Instant endAt,
    PromotionStatus status,
    PromotionEffectiveStatus effectiveStatus,
    int priority,
    Integer usageLimit,
    int usedCount,
    int version,
    List<PromotionTargetDto> targets) {}
