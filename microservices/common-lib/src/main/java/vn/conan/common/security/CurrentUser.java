package vn.conan.common.security;

import io.quarkus.security.identity.SecurityIdentity;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import vn.conan.common.domain.BusinessException;

@ApplicationScoped
public class CurrentUser {
  public static final String USER_ATTRIBUTE = "conan.user";
  @Inject SecurityIdentity identity;

  public String subject() {
    return view().id();
  }

  public String username() {
    return view().displayName();
  }

  public AuthUserView view() {
    AuthUserView user = identity.getAttribute(USER_ATTRIBUTE);
    if (user == null) throw new BusinessException(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ");
    return user;
  }
}
