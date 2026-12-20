package vn.conan.common.security;

import io.quarkus.security.identity.IdentityProviderManager;
import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.security.identity.request.AuthenticationRequest;
import io.quarkus.security.identity.request.BaseAuthenticationRequest;
import io.quarkus.vertx.http.runtime.security.ChallengeData;
import io.quarkus.vertx.http.runtime.security.HttpAuthenticationMechanism;
import io.quarkus.vertx.http.runtime.security.HttpCredentialTransport;
import io.smallrye.mutiny.Uni;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Set;

@io.quarkus.arc.properties.IfBuildProperty(name = "conan.gateway-auth", stringValue = "true")
@ApplicationScoped
public class GatewayHeaderAuthMechanism implements HttpAuthenticationMechanism {
  @org.eclipse.microprofile.config.inject.ConfigProperty(name = "conan.internal.secret") String secret;

  static final class HeaderRequest extends BaseAuthenticationRequest {
    final AuthUserView user;
    HeaderRequest(AuthUserView user) { this.user = user; }
  }

  @Override
  public Uni<SecurityIdentity> authenticate(RoutingContext context, IdentityProviderManager manager) {
    var headers = context.request().headers();
    String id = headers.get("X-User-Id");
    if (!secret.equals(headers.get(InternalAuthFilter.HEADER)) || id == null || id.isBlank()) {
      return Uni.createFrom().nullItem();
    }
    String role = headers.get("X-User-Role");
    if (role == null || !Set.of("admin", "staff", "customer").contains(role)) return Uni.createFrom().nullItem();
    try {
      String name = java.net.URLDecoder.decode(headers.get("X-User-Name") == null ? "" : headers.get("X-User-Name"),
          java.nio.charset.StandardCharsets.UTF_8);
      return manager.authenticate(new HeaderRequest(new AuthUserView(id, headers.get("X-User-Email"), name, role)));
    } catch (IllegalArgumentException malformedName) {
      return Uni.createFrom().nullItem();
    }
  }

  @Override
  public Uni<ChallengeData> getChallenge(RoutingContext context) {
    return Uni.createFrom().item(new ChallengeData(401, null, null));
  }

  @Override
  public Set<Class<? extends AuthenticationRequest>> getCredentialTypes() {
    return Set.of(HeaderRequest.class);
  }

  @Override
  public Uni<HttpCredentialTransport> getCredentialTransport(RoutingContext context) {
    return Uni.createFrom().item(new HttpCredentialTransport(
        HttpCredentialTransport.Type.OTHER_HEADER, "X-User-Id", "gateway"));
  }
}
