package vn.conan.modules.catalog.domain;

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
@Table(name = "stock_logs")
public class StockLogEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "book_id", nullable = false)
  private int bookId;

  @Column(name = "sku_id", nullable = false)
  private int skuId;

  @Column(name = "order_id", columnDefinition = "CHAR(36)")
  private String orderId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private StockLogType type;

  @Column(nullable = false)
  private int quantity;

  @Column(name = "stock_after", nullable = false)
  private int stockAfter;

  @Column(name = "performed_by", nullable = false, length = 255)
  private String performedBy;

  @Column(nullable = false, length = 300)
  private String note = "";

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  public StockLogEntity() {}

  public StockLogEntity(
      int bookId,
      int skuId,
      String orderId,
      StockLogType type,
      int quantity,
      int stockAfter,
      String performedBy,
      String note,
      Instant createdAt) {
    this.bookId = bookId;
    this.skuId = skuId;
    this.orderId = orderId;
    this.type = type;
    this.quantity = quantity;
    this.stockAfter = stockAfter;
    this.performedBy = performedBy;
    this.note = note == null ? "" : note;
    this.createdAt = createdAt;
  }

  public Integer getId() {
    return id;
  }

  public int getBookId() {
    return bookId;
  }

  public int getSkuId() {
    return skuId;
  }

  public String getOrderId() {
    return orderId;
  }

  public StockLogType getType() {
    return type;
  }

  public int getQuantity() {
    return quantity;
  }

  public int getStockAfter() {
    return stockAfter;
  }

  public String getPerformedBy() {
    return performedBy;
  }

  public String getNote() {
    return note;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
