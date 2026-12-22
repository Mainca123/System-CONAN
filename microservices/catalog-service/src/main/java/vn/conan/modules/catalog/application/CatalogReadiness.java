package vn.conan.modules.catalog.application;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.health.HealthCheck;
import org.eclipse.microprofile.health.HealthCheckResponse;
import org.eclipse.microprofile.health.Readiness;

@Readiness
@ApplicationScoped
public class CatalogReadiness implements HealthCheck {
  @Inject CatalogEvents events;

  @Override
  public HealthCheckResponse call() {
    boolean enabled = events.isEnabled();
    boolean connected = events.isConnected();
    return HealthCheckResponse.named("catalog-service")
        .status(!enabled || connected)
        .withData("rabbitmq", !enabled ? "disabled" : connected ? "connected" : "disconnected")
        .build();
  }
}
