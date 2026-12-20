package vn.conan.modules.auth.application;

import io.quarkus.elytron.security.common.BcryptUtil;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.auth.domain.UserEntity;
import vn.conan.modules.auth.infrastructure.UserRepository;

/** Shared validation, password hashing, and unique-account persistence rules for auth services. */
final class AuthAccountSupport {
  static final int BCRYPT_COST = 12;
  private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");

  private AuthAccountSupport() {}

  static String normalizeEmail(String email) {
    if (!validEmail(email)) {
      throw new BusinessException(400, "Email không hợp lệ.");
    }
    return email.strip().toLowerCase(Locale.ROOT);
  }

  static boolean validEmail(String email) {
    if (email == null) {
      return false;
    }
    String value = email.strip().toLowerCase(Locale.ROOT);
    return value.length() <= 254 && EMAIL.matcher(value).matches();
  }

  static String hashNewPassword(String password) {
    if (!validPassword(password)) {
      throw new BusinessException(400, "Mật khẩu phải có ít nhất 8 ký tự và tối đa 72 byte UTF-8.");
    }
    return BcryptUtil.bcryptHash(password, BCRYPT_COST);
  }

  static boolean validPassword(String password) {
    return password != null
        && password.length() <= 72
        && !password.isBlank()
        && password.codePointCount(0, password.length()) >= 8
        && password.getBytes(StandardCharsets.UTF_8).length <= 72
        && password.indexOf('\0') < 0;
  }

  static UserEntity createUser(
      UserRepository users, String email, String name, String hash, String role) {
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
}
