package vn.conan.modules.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "promotion_targets")
public class PromotionTargetEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "campaign_id", nullable = false)
  private PromotionCampaignEntity campaign;

  @Enumerated(EnumType.STRING)
  @Column(name = "target_type", nullable = false, length = 20)
  private PromotionTargetType targetType;

  @Column(name = "target_value", nullable = false, length = 150)
  private String targetValue;

  public PromotionTargetEntity() {}

  public PromotionTargetEntity(PromotionTargetType targetType, String targetValue) {
    this.targetType = targetType;
    this.targetValue = targetValue;
  }

  public Integer getId() {
    return id;
  }

  public PromotionCampaignEntity getCampaign() {
    return campaign;
  }

  public void setCampaign(PromotionCampaignEntity campaign) {
    this.campaign = campaign;
  }

  public PromotionTargetType getTargetType() {
    return targetType;
  }

  public void setTargetType(PromotionTargetType targetType) {
    this.targetType = targetType;
  }

  public String getTargetValue() {
    return targetValue;
  }

  public void setTargetValue(String targetValue) {
    this.targetValue = targetValue;
  }
}
