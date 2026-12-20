package vn.conan.modules.auth.security;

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

@ApplicationScoped
public class SessionAuthenticationMechanism implements HttpAuthenticationMechanism {
  static final class SessionRequest extends BaseAuthenticationRequest {
    final String token;

    SessionRequest(String token) {
      this.token = token;
    }
  }

  @Override
  public Uni<SecurityIdentity> authenticate(RoutingContext context, IdentityProviderManager manager) {
    var cookie = context.request().getCookie(SessionToken.COOKIE);
    if (cookie == null || !SessionToken.valid(cookie.getValue())) return Uni.createFrom().nullItem();
    return manager.authenticate(new SessionRequest(cookie.getValue()));
  }

  @Override
  public Uni<ChallengeData> getChallenge(RoutingContext context) {
    return Uni.createFrom().item(new ChallengeData(401, null, null));
  }

  @Override
  public Set<Class<? extends AuthenticationRequest>> getCredentialTypes() {
    return Set.of(SessionRequest.class);
  }

  @Override
  public Uni<HttpCredentialTransport> getCredentialTransport(RoutingContext context) {
    return Uni.createFrom().item(new HttpCredentialTransport(
        HttpCredentialTransport.Type.COOKIE, SessionToken.COOKIE, "conan-session"));
  }
}
