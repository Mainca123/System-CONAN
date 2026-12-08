package vn.conan.modules.auth.application;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.Optional;
import org.jboss.logging.Logger;
import vn.conan.common.config.AppConfig;
import vn.conan.common.security.SessionToken;
import vn.conan.modules.auth.domain.UserEntity;
import vn.conan.modules.auth.domain.UserSessionEntity;
import vn.conan.modules.auth.infrastructure.UserSessionRepository;

@ApplicationScoped
public class UserSessionService {
  private static final Logger LOG = Logger.getLogger(UserSessionService.class);

  @Inject UserSessionRepository sessions;
  @Inject AppConfig config;

  @Transactional
  public String issue(UserEntity user, String previousToken) {
    revoke(previousToken);
    String token = SessionToken.generate();
    Instant expiresAt = Instant.now().plus(config.auth().sessionLifetime());
    sessions.persist(new UserSessionEntity(SessionToken.hash(token), user, expiresAt));
    return token;
  }

  @Transactional
  public void revoke(String token) {
    if (SessionToken.valid(token)) sessions.deleteById(SessionToken.hash(token));
  }

  @Transactional
  public Optional<UserEntity> activeUser(String token) {
    return sessions.findActiveUser(SessionToken.hash(token), Instant.now());
  }

  @Transactional
  @Scheduled(every = "1h", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void deleteExpired() {
    long removed = sessions.delete("expiresAt <= ?1", Instant.now());
    if (removed > 0) {
      LOG.infof("Cleaned up %d expired user sessions", removed);
    }
  }
}
