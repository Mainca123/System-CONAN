package vn.conan.modules.auth.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "users")
public class UserEntity {
  @Id
  private String id;
  @Column(nullable = false, unique = true)
  private String email;
  @Column(name = "display_name", nullable = false)
  private String displayName;
  @Column(name = "password_hash", nullable = false)
  private String passwordHash;
  @Column(nullable = false)
  private String role;
  @Column(nullable = false)
  private boolean active;

  protected UserEntity() {}

  public UserEntity(String id, String email, String displayName, String passwordHash, String role) {
    this.id = id;
    this.email = email;
    this.displayName = displayName;
    this.passwordHash = passwordHash;
    this.role = role;
    this.active = true;
  }

  public String getId() { return id; }
  public String getEmail() { return email; }
  public String getDisplayName() { return displayName; }
  public void setDisplayName(String displayName) { this.displayName = displayName; }
  public String getPasswordHash() { return passwordHash; }
  public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
  public String getRole() { return role; }
  public void setRole(String role) { this.role = role; }
  public boolean isActive() { return active; }
  public void setActive(boolean active) { this.active = active; }
}
