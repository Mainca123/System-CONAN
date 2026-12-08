package vn.conan.modules.auth.application;

import static vn.conan.common.domain.Validation.required;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.jboss.logging.Logger;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.auth.api.AdminCreateUserRequest;
import vn.conan.modules.auth.api.AdminResetPasswordRequest;
import vn.conan.modules.auth.api.AdminUpdateUserRequest;
import vn.conan.modules.auth.api.AdminUserResponse;
import vn.conan.modules.auth.api.MessageResponse;
import vn.conan.modules.auth.domain.UserEntity;
import vn.conan.modules.auth.infrastructure.AuthUserMapper;
import vn.conan.modules.auth.infrastructure.PasswordResetTokenRepository;
import vn.conan.modules.auth.infrastructure.UserRepository;
import vn.conan.modules.auth.infrastructure.UserSessionRepository;

/** Admin user management service for listing, creating, updating, and resetting user accounts. */
@ApplicationScoped
public class AdminUserServiceImpl implements AdminUserService {
  private static final Logger LOG = Logger.getLogger(AdminUserServiceImpl.class);
  private static final Set<String> ALLOWED_ROLES = Set.of("customer", "staff", "admin");

  private final UserRepository users;
  private final UserSessionRepository sessionRepo;
  private final PasswordResetTokenRepository resetTokens;
  private final AuthUserMapper mapper;

  @Inject
  public AdminUserServiceImpl(
      UserRepository users,
      UserSessionRepository sessionRepo,
      PasswordResetTokenRepository resetTokens,
      AuthUserMapper mapper) {
    this.users = users;
    this.sessionRepo = sessionRepo;
    this.resetTokens = resetTokens;
    this.mapper = mapper;
  }

  @Override
  public List<AdminUserResponse> list() {
    return users.listAllOrdered().stream().map(mapper::toAdminResponse).toList();
  }

  @Override
  @Transactional
  public AdminUserResponse create(AdminCreateUserRequest request) {
    if (request == null) {
      throw new BusinessException(400, "Vui lòng nhập thông tin tài khoản.");
    }
    String email = AuthAccountSupport.normalizeEmail(request.email());
    String displayName = required(request.displayName(), 100);
    String hash = AuthAccountSupport.hashNewPassword(request.password());
    String role = normalizeRole(request.role());

    UserEntity created = AuthAccountSupport.createUser(users, email, displayName, hash, role);
    LOG.infof("Admin created user %s with role %s", created.getId(), role);
    return mapper.toAdminResponse(created);
  }

  @Override
  @Transactional
  public AdminUserResponse update(String actorId, String targetId, AdminUpdateUserRequest request) {
    if (request == null) {
      throw new BusinessException(400, "Vui lòng nhập thông tin cập nhật.");
    }
    UserEntity target = findTarget(targetId);

    String nextDisplayName =
        request.displayName() != null ? required(request.displayName(), 100) : null;
    String nextRole = request.role() != null ? normalizeRole(request.role()) : null;
    Boolean nextActive = request.active();

    if (actorId != null && actorId.equals(targetId)) {
      if (Boolean.FALSE.equals(nextActive)) {
        throw new BusinessException(409, "Không thể tự vô hiệu hóa tài khoản của chính mình.");
      }
      if (nextRole != null && !"admin".equals(nextRole)) {
        throw new BusinessException(409, "Không thể tự thay đổi vai trò quản trị của chính mình.");
      }
    }

    if (nextDisplayName != null) {
      target.setDisplayName(nextDisplayName);
    }

    boolean roleChanged = nextRole != null && !nextRole.equals(target.getRole());
    if (roleChanged) {
      target.setRole(nextRole);
    }

    boolean deactivated = Boolean.FALSE.equals(nextActive);
    if (nextActive != null) {
      target.setActive(nextActive);
    }

    if (deactivated || roleChanged) {
      sessionRepo.deleteByUserId(targetId);
    }

    LOG.infof(
        "Admin updated user %s (role=%s, active=%s)",
        targetId, target.getRole(), target.isActive());
    return mapper.toAdminResponse(target);
  }

  @Override
  @Transactional
  public MessageResponse resetPassword(String targetId, AdminResetPasswordRequest request) {
    if (request == null) {
      throw new BusinessException(400, "Vui lòng nhập mật khẩu mới.");
    }
    UserEntity target = findTarget(targetId);
    String newHash = AuthAccountSupport.hashNewPassword(request.newPassword());

    target.setPasswordHash(newHash);
    sessionRepo.deleteByUserId(targetId);
    resetTokens.deleteByUserId(targetId);
    LOG.infof("Admin reset password for user %s", targetId);
    return new MessageResponse("Đã đặt lại mật khẩu cho người dùng thành công.");
  }

  private UserEntity findTarget(String targetId) {
    if (targetId == null || targetId.isBlank()) {
      throw new BusinessException(404, "Không tìm thấy người dùng.");
    }
    return users
        .findByIdOptional(targetId)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy người dùng."));
  }

  private static String normalizeRole(String role) {
    if (role == null) {
      throw new BusinessException(400, "Vai trò chỉ chấp nhận customer, staff hoặc admin.");
    }
    String normalized = role.strip().toLowerCase(Locale.ROOT);
    if (!ALLOWED_ROLES.contains(normalized)) {
      throw new BusinessException(400, "Vai trò chỉ chấp nhận customer, staff hoặc admin.");
    }
    return normalized;
  }
}
