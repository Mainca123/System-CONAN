package vn.conan.modules.orders.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "return_requests")
public class ReturnRequestEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "order_id", nullable = false, unique = true, columnDefinition = "CHAR(36)")
  private String orderId;

  @Column(nullable = false, length = 255)
  private String owner;

  @Column(nullable = false, length = 1000)
  private String reason;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ReturnStatus status = ReturnStatus.PENDING;

  @Column(name = "refund_amount", nullable = false)
  private long refundAmount;

  @Column(name = "admin_note", nullable = false, length = 500)
  private String adminNote = "";

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  public ReturnRequestEntity() {}

  public ReturnRequestEntity(String orderId, String owner, String reason, long refundAmount, Instant now) {
    this.orderId = orderId;
    this.owner = owner;
    this.reason = reason;
    this.refundAmount = refundAmount;
    this.status = ReturnStatus.PENDING;
    this.createdAt = now;
    this.updatedAt = now;
  }

  public Integer getId() {
    return id;
  }

  public String getOrderId() {
    return orderId;
  }

  public String getOwner() {
    return owner;
  }

  public String getReason() {
    return reason;
  }

  public ReturnStatus getStatus() {
    return status;
  }

  public void setStatus(ReturnStatus status) {
    this.status = status;
  }

  public long getRefundAmount() {
    return refundAmount;
  }

  public void setRefundAmount(long refundAmount) {
    this.refundAmount = refundAmount;
  }

  public String getAdminNote() {
    return adminNote;
  }

  public void setAdminNote(String adminNote) {
    this.adminNote = adminNote == null ? "" : adminNote;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public void setUpdatedAt(Instant updatedAt) {
    this.updatedAt = updatedAt;
  }
}
