package vn.conan.modules.orders.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "user_vouchers")
public class UserVoucherEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(nullable = false, length = 255)
  private String owner;

  @Column(name = "voucher_id", nullable = false)
  private int voucherId;

  @Column(name = "claimed_at", nullable = false, updatable = false)
  private Instant claimedAt;

  public UserVoucherEntity() {}

  public UserVoucherEntity(String owner, int voucherId, Instant claimedAt) {
    this.owner = owner;
    this.voucherId = voucherId;
    this.claimedAt = claimedAt;
  }

  public Integer getId() {
    return id;
  }

  public String getOwner() {
    return owner;
  }

  public int getVoucherId() {
    return voucherId;
  }

  public Instant getClaimedAt() {
    return claimedAt;
  }
}
