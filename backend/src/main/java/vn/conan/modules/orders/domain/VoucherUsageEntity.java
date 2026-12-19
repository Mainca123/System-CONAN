package vn.conan.modules.orders.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "voucher_usages")
public class VoucherUsageEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "voucher_id", nullable = false)
  private int voucherId;

  @Column(name = "order_id", nullable = false, unique = true, columnDefinition = "CHAR(36)")
  private String orderId;

  @Column(nullable = false, length = 255)
  private String owner;

  @Column(name = "discount_amount", nullable = false)
  private long discountAmount;

  @Column(name = "used_at", nullable = false, updatable = false)
  private Instant usedAt;

  public VoucherUsageEntity() {}

  public VoucherUsageEntity(int voucherId, String orderId, String owner, long discountAmount, Instant usedAt) {
    this.voucherId = voucherId;
    this.orderId = orderId;
    this.owner = owner;
    this.discountAmount = discountAmount;
    this.usedAt = usedAt;
  }

  public Integer getId() {
    return id;
  }

  public int getVoucherId() {
    return voucherId;
  }

  public String getOrderId() {
    return orderId;
  }

  public String getOwner() {
    return owner;
  }

  public long getDiscountAmount() {
    return discountAmount;
  }

  public Instant getUsedAt() {
    return usedAt;
  }
}
