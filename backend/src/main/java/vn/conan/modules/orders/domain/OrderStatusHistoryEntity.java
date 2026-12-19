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
@Table(name = "order_status_history")
public class OrderStatusHistoryEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "order_id", nullable = false, columnDefinition = "CHAR(36)")
  private String orderId;

  @Enumerated(EnumType.STRING)
  @Column(name = "old_status", length = 30)
  private OrderStatus oldStatus;

  @Enumerated(EnumType.STRING)
  @Column(name = "new_status", nullable = false, length = 30)
  private OrderStatus newStatus;

  @Column(name = "updated_by", nullable = false, length = 255)
  private String updatedBy;

  @Column(nullable = false, length = 300)
  private String note = "";

  @Column(name = "changed_at", nullable = false, updatable = false)
  private Instant changedAt;

  public OrderStatusHistoryEntity() {}

  public OrderStatusHistoryEntity(
      String orderId, OrderStatus oldStatus, OrderStatus newStatus, String updatedBy, String note, Instant changedAt) {
    this.orderId = orderId;
    this.oldStatus = oldStatus;
    this.newStatus = newStatus;
    this.updatedBy = updatedBy == null || updatedBy.isBlank() ? "system" : updatedBy;
    this.note = note == null ? "" : note;
    this.changedAt = changedAt;
  }

  public Integer getId() {
    return id;
  }

  public String getOrderId() {
    return orderId;
  }

  public OrderStatus getOldStatus() {
    return oldStatus;
  }

  public OrderStatus getNewStatus() {
    return newStatus;
  }

  public String getUpdatedBy() {
    return updatedBy;
  }

  public String getNote() {
    return note;
  }

  public Instant getChangedAt() {
    return changedAt;
  }
}
