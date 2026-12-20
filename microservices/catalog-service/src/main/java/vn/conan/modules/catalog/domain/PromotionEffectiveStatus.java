package vn.conan.modules.catalog.domain;

import java.time.Instant;

public enum PromotionEffectiveStatus {
  DRAFT,
  EXPIRED,
  PAUSED,
  EXHAUSTED,
  SCHEDULED,
  ACTIVE;

  public static PromotionEffectiveStatus evaluate(
      PromotionStatus status,
      Instant startAt,
      Instant endAt,
      int usedCount,
      Integer usageLimit,
      Instant now) {
    if (status == PromotionStatus.DRAFT) return DRAFT;
    if (!now.isBefore(endAt)) return EXPIRED;
    if (status == PromotionStatus.PAUSED) return PAUSED;
    if (usageLimit != null && usedCount >= usageLimit) return EXHAUSTED;
    if (now.isBefore(startAt)) return SCHEDULED;
    return ACTIVE;
  }
}
