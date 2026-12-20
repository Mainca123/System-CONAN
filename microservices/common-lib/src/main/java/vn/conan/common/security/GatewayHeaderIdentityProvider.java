package vn.conan.common.security;

import io.quarkus.security.identity.AuthenticationRequestContext;
import io.quarkus.security.identity.IdentityProvider;
import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.security.runtime.QuarkusSecurityIdentity;
import io.smallrye.mutiny.Uni;
import jakarta.enterprise.context.ApplicationScoped;
import vn.conan.common.security.GatewayHeaderAuthMechanism.HeaderRequest;

@ApplicationScoped
public class GatewayHeaderIdentityProvider implements IdentityProvider<HeaderRequest> {

  @Override
  public Class<HeaderRequest> getRequestType() {
    return HeaderRequest.class;
  }

  @Override
  public Uni<SecurityIdentity> authenticate(HeaderRequest request, AuthenticationRequestContext context) {
    var user = request.user;
    return Uni.createFrom().item(QuarkusSecurityIdentity.builder()
          .setPrincipal(user::id)
          .addRole(user.role())
          .addAttribute(CurrentUser.USER_ATTRIBUTE, user)
          .build());
  }
}
