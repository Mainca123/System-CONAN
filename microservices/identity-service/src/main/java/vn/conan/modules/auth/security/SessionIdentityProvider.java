package vn.conan.modules.auth.security;

import vn.conan.common.security.CurrentUser;

import io.quarkus.security.AuthenticationFailedException;
import io.quarkus.security.identity.AuthenticationRequestContext;
import io.quarkus.security.identity.IdentityProvider;
import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.security.runtime.QuarkusSecurityIdentity;
import io.smallrye.mutiny.Uni;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import vn.conan.modules.auth.security.SessionAuthenticationMechanism.SessionRequest;
import vn.conan.modules.auth.application.UserSessionService;

@ApplicationScoped
public class SessionIdentityProvider implements IdentityProvider<SessionRequest> {
  @Inject UserSessionService sessions;

  @Override
  public Class<SessionRequest> getRequestType() {
    return SessionRequest.class;
  }

  @Override
  public Uni<SecurityIdentity> authenticate(SessionRequest request, AuthenticationRequestContext context) {
    return context.runBlocking(() -> {
      var user = sessions.activeUserProfile(request.token).orElseThrow(AuthenticationFailedException::new);
      return QuarkusSecurityIdentity.builder()
          .setPrincipal(user::id)
          .addRole(user.role())
          .addAttribute(CurrentUser.USER_ATTRIBUTE, user)
          .build();
    });
  }
}
