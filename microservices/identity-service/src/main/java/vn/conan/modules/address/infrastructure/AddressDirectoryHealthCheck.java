package vn.conan.modules.address.infrastructure;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.health.HealthCheck;
import org.eclipse.microprofile.health.HealthCheckResponse;
import org.eclipse.microprofile.health.Readiness;
import vn.conan.modules.address.infrastructure.VietnamAddressDirectory;

@Readiness
@ApplicationScoped
public class AddressDirectoryHealthCheck implements HealthCheck {
  @Inject VietnamAddressDirectory directory;

  @Override
  public HealthCheckResponse call() {
    int provinces = directory.provinces().size();
    return HealthCheckResponse.named("vietnam-address-directory")
        .status(provinces > 0)
        .withData("provinces", provinces)
        .build();
  }
}
