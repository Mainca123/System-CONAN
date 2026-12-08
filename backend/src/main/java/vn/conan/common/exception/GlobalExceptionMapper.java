package vn.conan.common.exception;

import io.quarkus.security.ForbiddenException;
import io.quarkus.security.UnauthorizedException;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.validation.ConstraintViolationException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import org.jboss.logging.Logger;
import org.jboss.resteasy.reactive.server.ServerExceptionMapper;
import vn.conan.common.domain.BusinessException;
import vn.conan.common.dto.ErrorResponse;

@ApplicationScoped
public class GlobalExceptionMapper {
  private static final Logger LOG = Logger.getLogger(GlobalExceptionMapper.class);

  @ServerExceptionMapper
  public Response handleBusiness(BusinessException error) {
    return json(error.status(), new ErrorResponse(error.getMessage(), error.code()));
  }

  @ServerExceptionMapper
  public Response handleValidation(ConstraintViolationException error) {
    List<ErrorResponse.FieldError> fields = error.getConstraintViolations().stream()
        .map(v -> new ErrorResponse.FieldError(extractField(v.getPropertyPath().toString()), v.getMessage()))
        .toList();
    String firstMessage = fields.isEmpty()
        ? "Dữ liệu đầu vào không hợp lệ."
        : fields.get(0).message();
    return json(400, ErrorResponse.validation(firstMessage, fields));
  }

  @ServerExceptionMapper
  public Response handleUnauthorized(UnauthorizedException error) {
    return json(401, new ErrorResponse("Vui lòng đăng nhập để tiếp tục.", "UNAUTHORIZED"));
  }

  @ServerExceptionMapper
  public Response handleForbidden(ForbiddenException error) {
    return json(403, new ErrorResponse("Tài khoản của bạn không có quyền thực hiện thao tác này.", "FORBIDDEN"));
  }

  @ServerExceptionMapper
  public Response handleWebApplication(WebApplicationException error) {
    int status = error.getResponse() == null ? 500 : error.getResponse().getStatus();
    if (status >= 500) {
      LOG.errorf(error, "Unhandled web application error (HTTP %d)", status);
      return json(status, new ErrorResponse("Hệ thống đang gặp sự cố. Vui lòng thử lại sau.", "INTERNAL_ERROR"));
    }
    String message = switch (status) {
      case 400 -> "Yêu cầu không hợp lệ.";
      case 404 -> "Không tìm thấy tài nguyên yêu cầu.";
      case 405 -> "Phương thức HTTP không được hỗ trợ.";
      case 415 -> "Định dạng dữ liệu không được hỗ trợ.";
      default -> "Không thể xử lý yêu cầu.";
    };
    return json(status, new ErrorResponse(message, "HTTP_" + status));
  }

  @ServerExceptionMapper
  public Response handleUnexpected(Throwable error) {
    LOG.error("Unhandled unexpected exception", error);
    return json(500, new ErrorResponse("Hệ thống đang gặp sự cố. Vui lòng thử lại sau.", "INTERNAL_ERROR"));
  }

  private static Response json(int status, ErrorResponse body) {
    return Response.status(status)
        .type(MediaType.APPLICATION_JSON)
        .entity(body)
        .build();
  }

  private static String extractField(String path) {
    int dot = path.lastIndexOf('.');
    return dot >= 0 ? path.substring(dot + 1) : path;
  }
}
