package vn.conan.modules.identity.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;
import java.time.Duration;
import java.util.Optional;

@jakarta.enterprise.context.ApplicationScoped
public class AppConfig {
  @jakarta.inject.Inject Auth auth;
  public Auth auth() { return auth; }

  @jakarta.inject.Inject RateLimit rateLimit;
  public RateLimit rateLimit() { return rateLimit; }

  @jakarta.inject.Inject Address address;
  public Address address() { return address; }

  @ConfigMapping(prefix = "conan.auth")
  public interface Auth {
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

  @ConfigMapping(prefix = "conan.rate-limit")
  public interface RateLimit {
    @WithDefault("20")
    int loginPerMinute();

    @WithDefault("6")
    int registerPerMinute();

    @WithDefault("4096")
    int maxTrackedClients();
  }

  @ConfigMapping(prefix = "conan.address")
  public interface Address {
    @WithDefault("true")
    boolean suggestionsEnabled();

    @WithDefault("https://diachi.vuiz.net/api/villages")
    String localitiesUrl();
  }

}
