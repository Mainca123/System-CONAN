package vn.conan.common.domain;

public final class BusinessException extends RuntimeException {
  private final int status;
  private final String code;

  public BusinessException(int status, String message) {
    this(status, defaultCode(status), message);
  }

  public BusinessException(int status, String code, String message) {
    super(message);
    this.status = status;
    this.code = code;
  }

  public int status() {
    return status;
  }

  public String code() {
    return code;
  }

  private static String defaultCode(int status) {
    return switch (status) {
      case 400 -> "BAD_REQUEST";
      case 401 -> "UNAUTHORIZED";
      case 403 -> "FORBIDDEN";
      case 404 -> "NOT_FOUND";
      case 409 -> "CONFLICT";
      case 429 -> "RATE_LIMITED";
      default -> "BUSINESS_ERROR";
    };
  }
}
