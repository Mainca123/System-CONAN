package vn.conan.common.domain;

public final class Validation {
  private Validation() {}

  public static String required(String value, int max) {
    if (value == null || value.isBlank() || value.strip().length() > max) {
      throw new BusinessException(400, "Vui lòng kiểm tra nội dung đã nhập");
    }
    return value.strip();
  }

  public static boolean validPhone(String phone) {
    return phone != null
        && phone.matches("[+0-9 ()-]{8,18}")
        && phone.chars().filter(Character::isDigit).count() >= 8;
  }
}
