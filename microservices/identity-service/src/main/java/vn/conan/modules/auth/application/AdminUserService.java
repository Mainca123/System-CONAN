package vn.conan.modules.auth.application;

import java.util.List;
import vn.conan.modules.auth.api.AdminCreateUserRequest;
import vn.conan.modules.auth.api.AdminResetPasswordRequest;
import vn.conan.modules.auth.api.AdminUpdateUserRequest;
import vn.conan.modules.auth.api.AdminUserResponse;
import vn.conan.modules.auth.api.MessageResponse;

public interface AdminUserService {
  List<AdminUserResponse> list();

  AdminUserResponse create(AdminCreateUserRequest request);

  AdminUserResponse update(String actorId, String targetId, AdminUpdateUserRequest request);

  MessageResponse resetPassword(String targetId, AdminResetPasswordRequest request);
}
