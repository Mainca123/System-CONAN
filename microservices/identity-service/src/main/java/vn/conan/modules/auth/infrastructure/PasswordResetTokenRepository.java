package vn.conan.modules.auth.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.Optional;
import vn.conan.modules.auth.domain.PasswordResetTokenEntity;
import vn.conan.modules.auth.domain.UserEntity;

@ApplicationScoped
public class PasswordResetTokenRepository implements PanacheRepositoryBase<PasswordResetTokenEntity, String> {
  public Optional<UserEntity> findActiveUser(String tokenHash, String email, Instant now) {
    return find("""
        from PasswordResetTokenEntity t join fetch t.user u
        where t.tokenHash = ?1 and u.email = ?2 and t.expiresAt > ?3 and u.active = true
        """, tokenHash, email, now)
        .firstResultOptional().map(PasswordResetTokenEntity::getUser);
  }

  public long deleteByUserId(String userId) {
    return delete("user.id = ?1", userId);
  }
}
