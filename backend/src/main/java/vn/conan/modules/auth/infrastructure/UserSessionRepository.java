package vn.conan.modules.auth.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.Optional;
import vn.conan.modules.auth.domain.UserEntity;
import vn.conan.modules.auth.domain.UserSessionEntity;

@ApplicationScoped
public class UserSessionRepository implements PanacheRepositoryBase<UserSessionEntity, String> {
  public Optional<UserEntity> findActiveUser(String hash, Instant now) {
    return find("""
        from UserSessionEntity s join fetch s.user u
        where s.tokenHash = ?1 and s.expiresAt > ?2 and u.active = true
        """, hash, now)
        .firstResultOptional().map(UserSessionEntity::getUser);
  }

  public long deleteByUserId(String userId) {
    return delete("user.id = ?1", userId);
  }
}
