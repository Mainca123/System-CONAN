package vn.conan.modules.auth.application;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;
import vn.conan.common.config.AppConfig;

@ApplicationScoped
public class AdminBootstrap {
  private static final Logger LOG = Logger.getLogger(AdminBootstrap.class);

  @Inject AppConfig config;
  @Inject AuthServiceImpl auth;

  void start(@Observes StartupEvent ignored) {
    var email = config.auth().adminEmail().filter(v -> !v.isBlank());
    var password = config.auth().adminPassword().filter(v -> !v.isBlank());
    if (email.isEmpty() && password.isEmpty()) return;
    if (email.isEmpty() || password.isEmpty()) {
      throw new IllegalStateException("Configure both AUTH_ADMIN_EMAIL and AUTH_ADMIN_PASSWORD");
    }
    auth.ensureAdmin(email.get(), password.get(), config.auth().syncAdminPassword());
    LOG.infof("Verified bootstrap administrator account: %s (syncPassword=%s)",
        email.get(), config.auth().syncAdminPassword());
  }
}
