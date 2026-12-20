package vn.conan.modules.orders.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "payment_transactions")
public class PaymentTransactionEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "transaction_id", nullable = false, unique = true, length = 100)
  private String transactionId;

  @Column(nullable = false, length = 20)
  private String source;

  @Column(nullable = false)
  private long amount;

  @Column(name = "order_code_received", length = 64)
  private String orderCodeReceived;

  @Column(name = "order_id", columnDefinition = "CHAR(36)")
  private String orderId;

  @Column(nullable = false, length = 30)
  private String outcome;

  @Column(name = "order_status", length = 30)
  private String orderStatus;

  @Column(name = "received_total", nullable = false)
  private long receivedTotal;

  @Column(name = "received_at", nullable = false, updatable = false)
  private Instant receivedAt;

  public PaymentTransactionEntity() {}

  public PaymentTransactionEntity(
      String transactionId,
      String source,
      long amount,
      String orderCodeReceived,
      String orderId,
      String outcome,
      String orderStatus,
      long receivedTotal,
      Instant receivedAt) {
    this.transactionId = transactionId;
    this.source = source;
    this.amount = amount;
    this.orderCodeReceived = orderCodeReceived;
    this.orderId = orderId;
    this.outcome = outcome;
    this.orderStatus = orderStatus;
    this.receivedTotal = receivedTotal;
    this.receivedAt = receivedAt;
  }

  public Integer getId() {
    return id;
  }

  public String getTransactionId() {
    return transactionId;
  }

  public String getSource() {
    return source;
  }

  public long getAmount() {
    return amount;
  }

  public String getOrderCodeReceived() {
    return orderCodeReceived;
  }

  public String getOrderId() {
    return orderId;
  }

  public void setOrderId(String orderId) {
    this.orderId = orderId;
  }

  public String getOutcome() {
    return outcome;
  }

  public String getOrderStatus() {
    return orderStatus;
  }

  public long getReceivedTotal() {
    return receivedTotal;
  }

  public Instant getReceivedAt() {
    return receivedAt;
  }
}
