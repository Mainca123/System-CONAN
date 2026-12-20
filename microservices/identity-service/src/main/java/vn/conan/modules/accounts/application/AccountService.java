package vn.conan.modules.accounts.application;

import vn.conan.modules.accounts.api.ProfileRequest;
import vn.conan.modules.accounts.api.ProfileResponse;

public interface AccountService {
  ProfileResponse get(String subject, String username);

  ProfileResponse save(String subject, ProfileRequest request);
}
