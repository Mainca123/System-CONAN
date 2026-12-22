package vn.conan.common.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import org.jboss.logging.MDC;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ErrorResponse(
    String message,
    String code,
    String requestId,
    @JsonFormat(shape = JsonFormat.Shape.STRING, timezone = "UTC") Instant timestamp,
    List<FieldError> errors) {

  public record FieldError(String field, String message) {}

  public ErrorResponse(String message) {
    this(message, "ERROR", currentRequestId(), Instant.now(), null);
  }

  public ErrorResponse(String message, String code) {
    this(message, code, currentRequestId(), Instant.now(), null);
  }

  public static ErrorResponse validation(String message, List<FieldError> errors) {
    return new ErrorResponse(message, "VALIDATION_ERROR", currentRequestId(), Instant.now(), errors);
  }

  private static String currentRequestId() {
    Object id = MDC.get("requestId");
    return id == null ? null : id.toString();
  }
}
