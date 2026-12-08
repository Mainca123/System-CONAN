package vn.conan.modules.assistant.infrastructure;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import vn.conan.common.config.AppConfig;
import vn.conan.common.domain.BusinessException;

@ApplicationScoped
public class AssistantThrottle {
  private final AppConfig.RateLimit config;
  private final Cache<String, AtomicInteger> requests;

  @Inject
  public AssistantThrottle(AppConfig appConfig) {
    this.config = appConfig.rateLimit();
    this.requests = Caffeine.newBuilder()
        .maximumSize(config.maxTrackedClients())
        .expireAfterWrite(Duration.ofMinutes(1))
        .build();
  }

  public void check(String client) {
    String key = client == null || client.isBlank() ? "unknown" : client;
    if (requests.get(key, ignored -> new AtomicInteger()).incrementAndGet() > config.assistantPerMinute()) {
      throw new BusinessException(429, "RATE_LIMITED",
          "Bạn hỏi quá nhanh, vui lòng thử lại sau ít phút");
    }
  }
}
