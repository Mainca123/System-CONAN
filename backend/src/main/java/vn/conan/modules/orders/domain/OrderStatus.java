package vn.conan.modules.orders.domain;

import java.util.EnumSet;
import java.util.Set;

public enum OrderStatus {
  PENDING,
  CONFIRMING,
  RELEASING,
  CONFIRMED,
  SHIPPED,
  DELIVERED,
  COMPLETED,
  RETURN_REQUESTED,
  RETURNED,
  REFUNDED,
  CANCELLED,
  OUT_OF_STOCK,
  PAYMENT_FAILED,
  EXPIRED;

  public boolean canTransitionTo(OrderStatus next) {
    if (next == null || next == this) return false;
    return switch (this) {
      case PENDING -> Set.of(CONFIRMED, CANCELLED, EXPIRED, OUT_OF_STOCK, PAYMENT_FAILED).contains(next);
      case CONFIRMED -> Set.of(SHIPPED, CANCELLED).contains(next);
      case SHIPPED -> next == DELIVERED;
      case DELIVERED -> Set.of(COMPLETED, RETURN_REQUESTED).contains(next);
      case COMPLETED -> next == RETURN_REQUESTED;
      case RETURN_REQUESTED -> Set.of(RETURNED, DELIVERED, COMPLETED).contains(next);
      case RETURNED -> next == REFUNDED;
      case CONFIRMING, RELEASING, REFUNDED, CANCELLED, OUT_OF_STOCK, PAYMENT_FAILED, EXPIRED -> false;
    };
  }

  public boolean isLockedForEdit() {
    return EnumSet.of(COMPLETED, CANCELLED, RETURN_REQUESTED, RETURNED, REFUNDED, EXPIRED).contains(this);
  }
}
