package vn.conan.modules.orders.domain;

public enum OrderStatus {
  PENDING,
  CONFIRMING,
  RELEASING,
  CONFIRMED,
  SHIPPED,
  DELIVERED,
  OUT_OF_STOCK,
  PAYMENT_FAILED,
  EXPIRED
}
