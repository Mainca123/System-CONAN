package vn.conan.modules.auth.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.jboss.logging.Logger;
import vn.conan.modules.identity.config.AppConfig;
import vn.conan.modules.auth.security.SessionToken;
import vn.conan.common.security.AuthUserView;
import vn.conan.modules.auth.domain.UserEntity;
import vn.conan.modules.auth.domain.UserSessionEntity;
import vn.conan.modules.auth.infrastructure.AuthUserMapper;
import vn.conan.modules.auth.infrastructure.UserSessionRepository;

@ApplicationScoped
public class UserSessionService {
  private static final Logger LOG = Logger.getLogger(UserSessionService.class);

  private record CachedSession(AuthUserView user, Instant cachedAt) {}

  private final Cache<String, CachedSession> sessionCache = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(2))
      .maximumSize(2048)
      .build();

  @Inject UserSessionRepository sessions;
  @Inject AuthUserMapper mapper;
  @Inject AppConfig config;

  @Transactional
  public String issue(UserEntity user, String previousToken) {
    revoke(previousToken);
    String token = SessionToken.generate();
    String hash = SessionToken.hash(token);
    Instant now = Instant.now();
    Instant expiresAt = now.plus(config.auth().sessionLifetime());
    sessions.persist(new UserSessionEntity(hash, user, expiresAt));
    if (cacheEnabled()) {
      sessionCache.put(hash, new CachedSession(mapper.toResponse(user), now));
    }
    return token;
  }

  @Transactional
  public void revoke(String token) {
    if (SessionToken.valid(token)) {
      String hash = SessionToken.hash(token);
      sessionCache.invalidate(hash);
      sessions.deleteById(hash);
    }
  }

  @Transactional
  public void revokeAllForUser(String userId) {
    if (userId == null || userId.isBlank()) return;
    sessions.deleteByUserId(userId);
    sessionCache.asMap().entrySet().removeIf(entry -> userId.equals(entry.getValue().user().id()));
  }

  @Transactional
  public Optional<UserEntity> activeUser(String token) {
    return sessions.findActiveUser(SessionToken.hash(token), Instant.now());
  }

  @Transactional
  public Optional<AuthUserView> introspect(String token) {
    if (!SessionToken.valid(token)) return Optional.empty();
    return sessions.findActiveUser(SessionToken.hash(token), Instant.now()).map(mapper::toResponse);
  }

  public Optional<AuthUserView> activeUserProfile(String token) {
    if (!SessionToken.valid(token)) return Optional.empty();
    String hash = SessionToken.hash(token);
    Instant now = Instant.now();
    Duration ttl = config.auth().sessionCacheTtl();
    if (ttl != null && !ttl.isZero() && !ttl.isNegative()) {
      CachedSession cached = sessionCache.getIfPresent(hash);
      if (cached != null && now.isBefore(cached.cachedAt().plus(ttl))) {
        return Optional.of(cached.user());
      }
    }
    Optional<AuthUserView> loaded = sessions.findActiveUser(hash, now)
        .map(mapper::toResponse);
    if (cacheEnabled()) {
      loaded.ifPresent(user -> sessionCache.put(hash, new CachedSession(user, now)));
    }
    return loaded;
  }

  private boolean cacheEnabled() {
    Duration ttl = config.auth().sessionCacheTtl();
    return ttl != null && !ttl.isZero() && !ttl.isNegative();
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
