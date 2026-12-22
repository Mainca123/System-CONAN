package vn.conan.modules.orders.application;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.health.HealthCheck;
import org.eclipse.microprofile.health.HealthCheckResponse;
import org.eclipse.microprofile.health.Readiness;

@Readiness
@ApplicationScoped
public class OrderReadiness implements HealthCheck {
  @Inject OrderEvents events;

  @Override
  public HealthCheckResponse call() {
    boolean enabled = events.isEnabled();
    boolean connected = events.isConnected();
    return HealthCheckResponse.named("order-payment-service")
        .status(!enabled || connected)
        .withData("rabbitmq", !enabled ? "disabled" : connected ? "connected" : "disconnected")
        .build();
  }
}
