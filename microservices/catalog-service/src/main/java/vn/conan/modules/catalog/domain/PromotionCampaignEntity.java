package vn.conan.modules.catalog.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "promotion_campaigns")
public class PromotionCampaignEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;
  @Column(nullable = false, length = 150)
  private String name;
  @Column(nullable = false, length = 500)
  private String description = "";
  @Enumerated(EnumType.STRING)
  @Column(name = "discount_type", nullable = false, length = 20)
  private DiscountType discountType;
  @Column(name = "discount_value", nullable = false, precision = 19, scale = 2)
  private BigDecimal discountValue;
  @Column(name = "start_at", nullable = false)
  private Instant startAt;
  @Column(name = "end_at", nullable = false)
  private Instant endAt;
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private PromotionStatus status = PromotionStatus.DRAFT;
  @Column(nullable = false)
  private int priority;
  @Column(name = "usage_limit")
  private Integer usageLimit;
  @Column(name = "used_count", nullable = false)
  private int usedCount;
  @Version
  @Column(nullable = false)
  private int version;

  @OneToMany(mappedBy = "campaign", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<PromotionTargetEntity> targets = new ArrayList<>();

  public PromotionEffectiveStatus effectiveStatus(Instant now) {
    return PromotionEffectiveStatus.evaluate(status, startAt, endAt, usedCount, usageLimit, now);
  }

  public void replaceTargets(List<PromotionTargetEntity> nextTargets) {
    targets.clear();
    for (PromotionTargetEntity target : nextTargets) {
      target.setCampaign(this);
      targets.add(target);
    }
  }

  public Integer getId() {
    return id;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public DiscountType getDiscountType() {
    return discountType;
  }

  public void setDiscountType(DiscountType discountType) {
    this.discountType = discountType;
  }

  public BigDecimal getDiscountValue() {
    return discountValue;
  }

  public void setDiscountValue(BigDecimal discountValue) {
    this.discountValue = discountValue;
  }

  public Instant getStartAt() {
    return startAt;
  }

  public void setStartAt(Instant startAt) {
    this.startAt = startAt;
  }

  public Instant getEndAt() {
    return endAt;
  }

  public void setEndAt(Instant endAt) {
    this.endAt = endAt;
  }

  public PromotionStatus getStatus() {
    return status;
  }

  public void setStatus(PromotionStatus status) {
    this.status = status;
  }

  public int getPriority() {
    return priority;
  }

  public void setPriority(int priority) {
    this.priority = priority;
  }

  public Integer getUsageLimit() {
    return usageLimit;
  }

  public void setUsageLimit(Integer usageLimit) {
    this.usageLimit = usageLimit;
  }

  public int getUsedCount() {
    return usedCount;
  }

  public int getVersion() {
    return version;
  }

  public List<PromotionTargetEntity> getTargets() {
    return targets;
  }
}
