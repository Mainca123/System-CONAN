package vn.conan.modules.auth.application;

import vn.conan.modules.auth.api.LoginRequest;
import vn.conan.modules.auth.api.RegistrationRequest;
import vn.conan.modules.auth.api.AuthUserResponse;

public interface AuthService {
  record Grant(String token, AuthUserResponse user) {}

  Grant register(RegistrationRequest request, String previousToken);

  Grant login(LoginRequest request, String previousToken);

  void logout(String token);
}
