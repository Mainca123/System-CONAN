package vn.conan.modules.orders.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "purchases")
public class PurchaseEntity {
  @Id
  @Column(columnDefinition = "CHAR(36)")
  private String id;
  @Column(nullable = false, length = 255)
  private String owner;
  @Column(name = "request_key", nullable = false, length = 80)
  private String requestKey;
  @Column(name = "request_hash", nullable = false, columnDefinition = "CHAR(64)")
  private String requestHash;
  @Column(nullable = false, length = 100)
  private String recipient;
  @Column(nullable = false, length = 300)
  private String address;
  @Column(nullable = false, length = 18)
  private String phone;
  @Column(nullable = false, length = 20)
  private String payment;
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private OrderStatus status;
  @Column(nullable = false)
  private long total;
  @Column(name = "lines_json", nullable = false, columnDefinition = "LONGTEXT")
  private String linesJson;
  @Column(nullable = false, updatable = false)
  private Instant created;
  @Column(name = "inventory_reserved", nullable = false)
  private boolean inventoryReserved;
  @Column(name = "inventory_deducted", nullable = false)
  private boolean inventoryDeducted;
  @Column(name = "voucher_id")
  private Integer voucherId;
  @Column(name = "voucher_code", length = 50)
  private String voucherCode;
  @Column(name = "discount_total", nullable = false)
  private long discountTotal;
  @Column(name = "voucher_refunded", nullable = false)
  private boolean voucherRefunded;
  @Column(name = "order_code", length = 32, unique = true)
  private String orderCode;
  @Column(name = "payment_deadline")
  private Instant paymentDeadline;
  @Column(name = "delivered_at")
  private Instant deliveredAt;
  @Enumerated(EnumType.STRING)
  @Column(name = "status_before_return", length = 30)
  private OrderStatus statusBeforeReturn;

  public void finish(OrderStatus status, long total, String linesJson) {
    this.status = status;
    this.total = total;
    this.linesJson = linesJson;
  }

  public void applyVoucher(Integer voucherId, String voucherCode, long discountTotal) {
    this.voucherId = voucherId;
    this.voucherCode = voucherCode;
    this.discountTotal = discountTotal;
  }

  public void markCancelled() {
    this.status = OrderStatus.CANCELLED;
    this.inventoryReserved = false;
    this.inventoryDeducted = false;
  }

  public String getId() {
    return id;
  }

  public String getOwner() {
    return owner;
  }

  public String getRequestKey() {
    return requestKey;
  }

  public String getRequestHash() {
    return requestHash;
  }

  public String getRecipient() {
    return recipient;
  }

  public String getAddress() {
    return address;
  }

  public String getPhone() {
    return phone;
  }

  public String getPayment() {
    return payment;
  }

  public OrderStatus getStatus() {
    return status;
  }

  public long getTotal() {
    return total;
  }

  public String getLinesJson() {
    return linesJson;
  }

  public Instant getCreated() {
    return created;
  }

  public boolean isInventoryReserved() {
    return inventoryReserved;
  }

  public void setInventoryReserved(boolean inventoryReserved) {
    this.inventoryReserved = inventoryReserved;
  }

  public boolean isInventoryDeducted() {
    return inventoryDeducted;
  }

  public void setInventoryDeducted(boolean inventoryDeducted) {
    this.inventoryDeducted = inventoryDeducted;
  }

  public Integer getVoucherId() {
    return voucherId;
  }

  public String getVoucherCode() {
    return voucherCode;
  }

  public long getDiscountTotal() {
    return discountTotal;
  }

  public boolean isVoucherRefunded() {
    return voucherRefunded;
  }

  public void setVoucherRefunded(boolean voucherRefunded) {
    this.voucherRefunded = voucherRefunded;
  }

  public String getOrderCode() {
    return orderCode;
  }

  public void setOrderCode(String orderCode) {
    this.orderCode = orderCode;
  }

  public Instant getPaymentDeadline() {
    return paymentDeadline;
  }

  public void setPaymentDeadline(Instant paymentDeadline) {
    this.paymentDeadline = paymentDeadline;
  }

  public Instant getDeliveredAt() {
    return deliveredAt;
  }

  public void setDeliveredAt(Instant deliveredAt) {
    this.deliveredAt = deliveredAt;
  }

  public OrderStatus getStatusBeforeReturn() {
    return statusBeforeReturn;
  }

  public void setStatusBeforeReturn(OrderStatus statusBeforeReturn) {
    this.statusBeforeReturn = statusBeforeReturn;
  }

}
