package vn.conan.common.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;
import java.time.Duration;
import java.util.Optional;

@ConfigMapping(prefix = "conan")
public interface AppConfig {
  Auth auth();

  RateLimit rateLimit();

  Address address();

  Assistant assistant();

  Payment payment();

  interface Payment {
    @WithDefault("15")
    int deadlineMinutes();

    @WithDefault("30")
    int reconciliationHoldMinutes();

    @WithDefault("7")
    int returnWindowDays();

    @WithDefault("demo")
    String sepayMode();

    Optional<String> sepayWebhookSecret();
  }

  interface Auth {
    @WithDefault("false")
    boolean cookieSecure();

    Optional<String> adminEmail();

    Optional<String> adminPassword();

    @WithDefault("false")
    boolean syncAdminPassword();

    Optional<String> staffEmail();

    Optional<String> staffPassword();

    @WithDefault("24H")
    Duration sessionLifetime();

    @WithDefault("45S")
    Duration sessionCacheTtl();
  }

  interface RateLimit {
    @WithDefault("20")
    int loginPerMinute();

    @WithDefault("6")
    int registerPerMinute();

    @WithDefault("30")
    int assistantPerMinute();

    @WithDefault("4096")
    int maxTrackedClients();
  }

  interface Address {
    @WithDefault("https://diachi.vuiz.net/api/villages")
    String localitiesUrl();
  }

  interface Assistant {
    Optional<String> llmApiUrl();

    Optional<String> llmApiKey();

    @WithDefault("conan")
    String llmModel();

    @WithDefault("http://localhost:11434")
    String ollamaUrl();

    @WithDefault("qwen2.5:0.5b")
    String ollamaModel();

    Optional<String> ragApiUrl();
  }
}
