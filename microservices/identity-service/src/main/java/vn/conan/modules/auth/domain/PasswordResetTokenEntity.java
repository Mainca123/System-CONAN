package vn.conan.modules.auth.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "password_reset_tokens")
public class PasswordResetTokenEntity {
  @Id
  @Column(name = "token_hash", length = 64)
  private String tokenHash;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false)
  private UserEntity user;

  @Column(name = "expires_at", nullable = false)
  private Instant expiresAt;

  protected PasswordResetTokenEntity() {}

  public PasswordResetTokenEntity(String tokenHash, UserEntity user, Instant expiresAt) {
    this.tokenHash = tokenHash;
    this.user = user;
    this.expiresAt = expiresAt;
  }

  public String getTokenHash() { return tokenHash; }
  public UserEntity getUser() { return user; }
  public Instant getExpiresAt() { return expiresAt; }
}
