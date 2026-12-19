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
@Table(name = "payments")
public class PaymentEntity {
  private static final int MAX_NOTE = 500;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "order_id", nullable = false, unique = true, columnDefinition = "CHAR(36)")
  private String orderId;

  @Column(nullable = false, length = 20)
  private String method;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private PaymentStatus status = PaymentStatus.PENDING;

  @Column(nullable = false)
  private long amount;

  @Column(name = "received_amount", nullable = false)
  private long receivedAmount;

  @Column(name = "transaction_id", length = 100)
  private String transactionId;

  @Column(name = "reconciliation_note", nullable = false, length = 500)
  private String reconciliationNote = "";

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  public PaymentEntity() {}

  public PaymentEntity(String orderId, String method, PaymentStatus status, long amount, Instant now) {
    this.orderId = orderId;
    this.method = method;
    this.status = status;
    this.amount = amount;
    this.receivedAmount = status == PaymentStatus.PAID ? amount : 0L;
    this.createdAt = now;
    this.updatedAt = now;
  }

  public void addReceived(long delta, Instant now) {
    if (delta > 0) {
      this.receivedAmount += delta;
      this.updatedAt = now;
    }
  }

  public boolean knowsTransaction(String txn) {
    if (txn == null || txn.isBlank()) return false;
    if (txn.equals(transactionId)) return true;
    return reconciliationNote != null && reconciliationNote.contains("TXN=" + txn);
  }

  public void appendNote(String entry) {
    if (entry == null || entry.isBlank()) return;
    String clean = entry.strip();
    if (reconciliationNote == null || reconciliationNote.isBlank()) {
      reconciliationNote = clean.length() <= MAX_NOTE ? clean : clean.substring(0, MAX_NOTE);
      return;
    }
    if (reconciliationNote.contains(clean)) return;
    String combined = reconciliationNote + " | " + clean;
    if (combined.length() <= MAX_NOTE) {
      reconciliationNote = combined;
    } else {
      reconciliationNote = combined.substring(combined.length() - MAX_NOTE);
    }
  }

  public Integer getId() {
    return id;
  }

  public String getOrderId() {
    return orderId;
  }

  public String getMethod() {
    return method;
  }

  public PaymentStatus getStatus() {
    return status;
  }

  public void setStatus(PaymentStatus status) {
    this.status = status;
  }

  public long getAmount() {
    return amount;
  }

  public long getReceivedAmount() {
    return receivedAmount;
  }

  public String getTransactionId() {
    return transactionId;
  }

  public void setTransactionId(String transactionId) {
    this.transactionId = transactionId;
  }

  public String getReconciliationNote() {
    return reconciliationNote;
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
