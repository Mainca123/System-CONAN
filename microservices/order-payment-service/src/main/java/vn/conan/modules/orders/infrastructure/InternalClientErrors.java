package vn.conan.modules.orders.infrastructure;

import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.rest.client.ext.ResponseExceptionMapper;
import vn.conan.common.domain.BusinessException;
import vn.conan.common.dto.ErrorResponse;

public class InternalClientErrors implements ResponseExceptionMapper<BusinessException> {
  public BusinessException toThrowable(Response response) {
    if (response.getStatus() >= 500) return new BusinessException(503, "Internal service unavailable");
    try {
      var error = response.readEntity(ErrorResponse.class);
      return new BusinessException(response.getStatus(), error.code(), error.message());
    } catch (RuntimeException e) {
      return new BusinessException(response.getStatus(), "Internal request rejected");
    }
  }
}
