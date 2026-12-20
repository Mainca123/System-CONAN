package vn.conan.modules.auth.application;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;
import vn.conan.modules.identity.config.AppConfig;

@ApplicationScoped
public class AdminBootstrap {
  private static final Logger LOG = Logger.getLogger(AdminBootstrap.class);

  @Inject AppConfig config;
  @Inject AuthServiceImpl auth;

  void start(@Observes StartupEvent ignored) {
    var adminEmail = config.auth().adminEmail().filter(v -> !v.isBlank());
    var adminPassword = config.auth().adminPassword().filter(v -> !v.isBlank());
    if (adminEmail.isPresent() || adminPassword.isPresent()) {
      if (adminEmail.isEmpty() || adminPassword.isEmpty()) {
        throw new IllegalStateException("Configure both AUTH_ADMIN_EMAIL and AUTH_ADMIN_PASSWORD");
      }
      auth.ensureAdmin(adminEmail.get(), adminPassword.get(), config.auth().syncAdminPassword());
      LOG.infof("Verified bootstrap administrator account: %s (syncPassword=%s)",
          adminEmail.get(), config.auth().syncAdminPassword());
    }

    var staffEmail = config.auth().staffEmail().filter(v -> !v.isBlank());
    var staffPassword = config.auth().staffPassword().filter(v -> !v.isBlank());
    if (staffEmail.isPresent() && staffPassword.isPresent()) {
      auth.ensureStaff(staffEmail.get(), staffPassword.get(), config.auth().syncAdminPassword());
      LOG.infof("Verified bootstrap staff account: %s (syncPassword=%s)",
          staffEmail.get(), config.auth().syncAdminPassword());
    }
  }
}
