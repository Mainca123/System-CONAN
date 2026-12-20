package vn.conan.modules.orders.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;
import java.util.Optional;

@jakarta.enterprise.context.ApplicationScoped
public class AppConfig {
  @jakarta.inject.Inject Payment payment;
  public Payment payment() { return payment; }

  @ConfigMapping(prefix = "conan.payment")
  public interface Payment {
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

}
