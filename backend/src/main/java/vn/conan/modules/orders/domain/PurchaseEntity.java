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

  public void finish(OrderStatus status, long total, String linesJson) {
    this.status = status;
    this.total = total;
    this.linesJson = linesJson;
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

}
