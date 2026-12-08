package vn.conan.common.security;

import io.quarkus.security.identity.SecurityIdentity;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.auth.api.AuthUserResponse;

@ApplicationScoped
public class CurrentUser {
  @Inject SecurityIdentity identity;

  public String subject() {
    return view().id();
  }

  public String username() {
    return view().displayName();
  }

  public AuthUserResponse view() {
    AuthUserResponse user = identity.getAttribute(SessionToken.USER_ATTRIBUTE);
    if (user == null) throw new BusinessException(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ");
    return user;
  }
}
