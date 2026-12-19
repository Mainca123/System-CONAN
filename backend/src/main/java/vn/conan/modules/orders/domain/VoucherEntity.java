package vn.conan.modules.orders.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "vouchers")
public class VoucherEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(nullable = false, unique = true, length = 50)
  private String code;

  @Enumerated(EnumType.STRING)
  @Column(name = "discount_type", nullable = false, length = 20)
  private VoucherDiscountType discountType;

  @Column(name = "discount_value", nullable = false, precision = 19, scale = 2)
  private BigDecimal discountValue;

  @Column(name = "min_order_value", nullable = false)
  private long minOrderValue;

  @Column(name = "max_discount_amount")
  private Long maxDiscountAmount;

  @Column(name = "start_date", nullable = false)
  private Instant startDate;

  @Column(name = "end_date", nullable = false)
  private Instant endDate;

  @Column(nullable = false)
  private int quantity;

  @Column(nullable = false)
  private boolean active = true;

  @Column(name = "applicable_genre", length = 80)
  private String applicableGenre;

  @Column(name = "usage_limit_per_user")
  private Integer usageLimitPerUser;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private VoucherVisibility visibility = VoucherVisibility.PUBLIC;

  public Integer getId() {
    return id;
  }

  public String getCode() {
    return code;
  }

  public void setCode(String code) {
    this.code = code;
  }

  public VoucherDiscountType getDiscountType() {
    return discountType;
  }

  public void setDiscountType(VoucherDiscountType discountType) {
    this.discountType = discountType;
  }

  public BigDecimal getDiscountValue() {
    return discountValue;
  }

  public void setDiscountValue(BigDecimal discountValue) {
    this.discountValue = discountValue;
  }

  public long getMinOrderValue() {
    return minOrderValue;
  }

  public void setMinOrderValue(long minOrderValue) {
    this.minOrderValue = minOrderValue;
  }

  public Long getMaxDiscountAmount() {
    return maxDiscountAmount;
  }

  public void setMaxDiscountAmount(Long maxDiscountAmount) {
    this.maxDiscountAmount = maxDiscountAmount;
  }

  public Instant getStartDate() {
    return startDate;
  }

  public void setStartDate(Instant startDate) {
    this.startDate = startDate;
  }

  public Instant getEndDate() {
    return endDate;
  }

  public void setEndDate(Instant endDate) {
    this.endDate = endDate;
  }

  public int getQuantity() {
    return quantity;
  }

  public void setQuantity(int quantity) {
    this.quantity = quantity;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }

  public String getApplicableGenre() {
    return applicableGenre;
  }

  public void setApplicableGenre(String applicableGenre) {
    this.applicableGenre = applicableGenre;
  }

  public Integer getUsageLimitPerUser() {
    return usageLimitPerUser;
  }

  public void setUsageLimitPerUser(Integer usageLimitPerUser) {
    this.usageLimitPerUser = usageLimitPerUser;
  }

  public VoucherVisibility getVisibility() {
    return visibility;
  }

  public void setVisibility(VoucherVisibility visibility) {
    this.visibility = visibility;
  }
}
