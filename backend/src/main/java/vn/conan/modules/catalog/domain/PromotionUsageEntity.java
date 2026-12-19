package vn.conan.modules.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "promotion_usages")
public class PromotionUsageEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "campaign_id", nullable = false)
  private int campaignId;

  @Column(name = "order_id", nullable = false, columnDefinition = "CHAR(36)")
  private String orderId;

  @Column(nullable = false, length = 255)
  private String owner;

  @Column(nullable = false)
  private int units;

  @Column(name = "discount_amount", nullable = false)
  private long discountAmount;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  public PromotionUsageEntity() {}

  public PromotionUsageEntity(int campaignId, String orderId, String owner, int units, long discountAmount, Instant createdAt) {
    this.campaignId = campaignId;
    this.orderId = orderId;
    this.owner = owner;
    this.units = units;
    this.discountAmount = discountAmount;
    this.createdAt = createdAt;
  }

  public Integer getId() {
    return id;
  }

  public int getCampaignId() {
    return campaignId;
  }

  public String getOrderId() {
    return orderId;
  }

  public String getOwner() {
    return owner;
  }

  public int getUnits() {
    return units;
  }

  public long getDiscountAmount() {
    return discountAmount;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
