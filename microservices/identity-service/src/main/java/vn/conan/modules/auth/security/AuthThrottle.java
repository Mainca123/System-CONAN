package vn.conan.modules.auth.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import vn.conan.modules.identity.config.AppConfig;
import vn.conan.common.domain.BusinessException;

@ApplicationScoped
public class AuthThrottle {
  private final AppConfig.RateLimit config;
  private final Cache<String, AtomicInteger> attempts;

  @Inject
  public AuthThrottle(AppConfig appConfig) {
    this.config = appConfig.rateLimit();
    this.attempts = Caffeine.newBuilder()
        .maximumSize(config.maxTrackedClients())
        .expireAfterWrite(Duration.ofMinutes(1))
        .build();
  }

  public void check(String address, boolean registration) {
    String key = (registration ? "register:" : "login:") + (address == null ? "unknown" : address);
    int limit = registration ? config.registerPerMinute() : config.loginPerMinute();
    if (attempts.get(key, ignored -> new AtomicInteger()).incrementAndGet() > limit) {
      throw new BusinessException(429, "RATE_LIMITED",
          "Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.");
    }
  }
}
