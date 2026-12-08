package vn.conan.common.security;

import io.quarkus.security.AuthenticationFailedException;
import io.quarkus.security.identity.AuthenticationRequestContext;
import io.quarkus.security.identity.IdentityProvider;
import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.security.runtime.QuarkusSecurityIdentity;
import io.smallrye.mutiny.Uni;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import vn.conan.common.security.SessionAuthenticationMechanism.SessionRequest;
import vn.conan.modules.auth.application.UserSessionService;
import vn.conan.modules.auth.infrastructure.AuthUserMapper;

@ApplicationScoped
public class SessionIdentityProvider implements IdentityProvider<SessionRequest> {
  @Inject UserSessionService sessions;
  @Inject AuthUserMapper mapper;

  @Override
  public Class<SessionRequest> getRequestType() {
    return SessionRequest.class;
  }

  @Override
  public Uni<SecurityIdentity> authenticate(SessionRequest request, AuthenticationRequestContext context) {
    return context.runBlocking(() -> {
      var user = sessions.activeUser(request.token).orElseThrow(AuthenticationFailedException::new);
      return QuarkusSecurityIdentity.builder()
          .setPrincipal(user::getId)
          .addRole(user.getRole())
          .addAttribute(SessionToken.USER_ATTRIBUTE, mapper.toResponse(user))
          .build();
    });
  }
}
