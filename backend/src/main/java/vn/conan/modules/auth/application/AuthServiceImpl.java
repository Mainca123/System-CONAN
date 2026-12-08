package vn.conan.modules.auth.application;

import static vn.conan.common.domain.Validation.required;

import io.quarkus.elytron.security.common.BcryptUtil;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;
import vn.conan.common.domain.BusinessException;
import vn.conan.common.security.SessionToken;
import vn.conan.modules.auth.api.ForgotPasswordRequest;
import vn.conan.modules.auth.api.LoginRequest;
import vn.conan.modules.auth.api.MessageResponse;
import vn.conan.modules.auth.api.RegistrationRequest;
import vn.conan.modules.auth.api.ResetPasswordRequest;
import vn.conan.modules.auth.domain.PasswordResetTokenEntity;
import vn.conan.modules.auth.domain.UserEntity;
import vn.conan.modules.auth.infrastructure.AuthUserMapper;
import vn.conan.modules.auth.infrastructure.PasswordResetTokenRepository;
import vn.conan.modules.auth.infrastructure.UserRepository;
import vn.conan.modules.auth.infrastructure.UserSessionRepository;

@ApplicationScoped
public class AuthServiceImpl implements AuthService {
  private static final Logger LOG = Logger.getLogger(AuthServiceImpl.class);
  private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");
  private static final Pattern RESET_CODE = Pattern.compile("\\d{6}");
  private static final SecureRandom RANDOM = new SecureRandom();
  private static final Duration RESET_TTL = Duration.ofMinutes(15);
  private static final int BCRYPT_COST = 12;
  private static final String DUMMY_HASH =
      BcryptUtil.bcryptHash(UUID.randomUUID().toString(), BCRYPT_COST);

  @Inject UserRepository users;
  @Inject UserSessionService sessions;
  @Inject UserSessionRepository sessionRepo;
  @Inject PasswordResetTokenRepository resetTokens;
  @Inject AuthUserMapper mapper;

  @Override
  @Transactional
  public Grant register(RegistrationRequest request, String previousToken) {
    if (request == null) throw new BusinessException(400, "Vui lòng nhập thông tin đăng ký.");
    String name = required(request.displayName(), 100);
    String email = normalizeEmail(request.email());
    String hash = hashNewPassword(request.password());
    UserEntity user = create(email, name, hash, "customer");
    return grant(user, previousToken);
  }

  @Override
  public Grant login(LoginRequest request, String previousToken) {
    if (request == null || !validEmail(request.email()) || !validPassword(request.password())) {
      throw invalidLogin();
    }

    var user = users.findByEmail(normalizeEmail(request.email())).orElse(null);
    // Check a bcrypt hash for unknown accounts too.
    String hash = user == null ? DUMMY_HASH : user.getPasswordHash();
    if (!BcryptUtil.matches(request.password(), hash) || user == null || !user.isActive()) {
      throw invalidLogin();
    }
    return grant(user, previousToken);
  }

  @Override
  public void logout(String token) {
    sessions.revoke(token);
  }

  @Override
  @Transactional
  public MessageResponse requestPasswordReset(ForgotPasswordRequest request) {
    if (request == null || !validEmail(request.email())) {
      throw new BusinessException(400, "Email không hợp lệ.");
    }
    String email = normalizeEmail(request.email());
    var user = users.findByEmail(email).orElse(null);
    if (user != null && user.isActive()) {
      resetTokens.deleteByUserId(user.getId());
      String code = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
      String hash = SessionToken.hash(email + ":" + code);
      resetTokens.persist(new PasswordResetTokenEntity(hash, user, Instant.now().plus(RESET_TTL)));
      LOG.warnf("[PASSWORD_RESET] email=%s code=%s (hiệu lực 15 phút)", email, code);
    }
    return new MessageResponse(
        "Nếu email tồn tại, mã đặt lại mật khẩu 6 số (hiệu lực 15 phút) đã được tạo. Kiểm tra hộp thư hoặc liên hệ quản trị viên (log máy chủ) để nhận mã.");
  }

  @Override
  @Transactional
  public MessageResponse resetPassword(ResetPasswordRequest request) {
    if (request == null || !validEmail(request.email()) || request.code() == null) {
      throw new BusinessException(400, "Vui lòng nhập đầy đủ email, mã xác nhận và mật khẩu mới.");
    }
    String email = normalizeEmail(request.email());
    String code = request.code().strip();
    if (!RESET_CODE.matcher(code).matches()) {
      throw new BusinessException(400, "Mã xác nhận gồm 6 chữ số.");
    }
    String newHash = hashNewPassword(request.newPassword());
    String tokenHash = SessionToken.hash(email + ":" + code);
    var user = resetTokens.findActiveUser(tokenHash, email, Instant.now())
        .orElseThrow(() -> new BusinessException(400, "Mã xác nhận không đúng hoặc đã hết hạn."));
    user.setPasswordHash(newHash);
    resetTokens.deleteByUserId(user.getId());
    sessionRepo.deleteByUserId(user.getId());
    LOG.infof("Password reset completed for user %s", user.getId());
    return new MessageResponse("Đã đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
  }

  @Transactional
  public void ensureAdmin(String address, String password) {
    ensureAdmin(address, password, false);
  }

  @Transactional
  public void ensureAdmin(String address, String password, boolean syncPassword) {
    String email = normalizeEmail(address);
    var existing = users.findByEmail(email).orElse(null);
    if (existing == null) {
      create(email, "Quản trị nhà sách", hashNewPassword(password), "admin");
    } else if (!"admin".equals(existing.getRole())) {
      throw new IllegalStateException("AUTH_ADMIN_EMAIL already belongs to a non-admin account");
    } else if (syncPassword) {
      existing.setPasswordHash(hashNewPassword(password));
      sessionRepo.deleteByUserId(existing.getId());
      LOG.infof("Synchronized administrator password from AUTH_ADMIN_PASSWORD for %s", email);
    }
  }

  private UserEntity create(String email, String name, String hash, String role) {
    var user = new UserEntity(UUID.randomUUID().toString(), email, name, hash, role);
    try {
      users.persistAndFlush(user);
      return user;
    } catch (RuntimeException e) {
      for (Throwable error = e; error != null; error = error.getCause()) {
        if (error instanceof SQLException sql
            && (sql.getErrorCode() == 1062 || "23505".equals(sql.getSQLState()))) {
          throw new BusinessException(409, "Email đã được đăng ký.");
        }
      }
      throw e;
    }
  }

  private Grant grant(UserEntity user, String previousToken) {
    return new Grant(sessions.issue(user, previousToken), mapper.toResponse(user));
  }

  private static String normalizeEmail(String email) {
    if (!validEmail(email)) throw new BusinessException(400, "Email không hợp lệ.");
    return email.strip().toLowerCase(Locale.ROOT);
  }

  private static boolean validEmail(String email) {
    if (email == null) return false;
    String value = email.strip().toLowerCase(Locale.ROOT);
    return value.length() <= 254 && EMAIL.matcher(value).matches();
  }

  private static String hashNewPassword(String password) {
    if (!validPassword(password)) {
      throw new BusinessException(400, "Mật khẩu phải có ít nhất 12 ký tự và tối đa 72 byte UTF-8.");
    }
    return BcryptUtil.bcryptHash(password, BCRYPT_COST);
  }

  private static boolean validPassword(String password) {
    return password != null && password.length() <= 72
        && !password.isBlank()
        && password.codePointCount(0, password.length()) >= 12
        && password.getBytes(StandardCharsets.UTF_8).length <= 72
        && password.indexOf('\0') < 0;
  }

  private static BusinessException invalidLogin() {
    return new BusinessException(401, "Email hoặc mật khẩu không đúng.");
  }
}
