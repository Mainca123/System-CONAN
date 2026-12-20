package vn.conan.common.security;

import jakarta.annotation.Priority;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ResourceInfo;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import java.util.Set;
import vn.conan.common.dto.ErrorResponse;

@Provider
@Priority(Priorities.AUTHENTICATION)
public class BrowserWriteFilter implements ContainerRequestFilter {
  @Context ResourceInfo resource;
  private static final Set<String> READ_ONLY = Set.of("GET", "HEAD", "OPTIONS");

  @Override
  public void filter(ContainerRequestContext request) {
    if (READ_ONLY.contains(request.getMethod()) || resource.getResourceClass().isAnnotationPresent(InternalEndpoint.class)
        || (request.getUriInfo().getPath().endsWith("/payments/webhook/sepay") && request.getHeaderString("Sec-Fetch-Site") == null)) {
      return;
    }

    String fetchSite = request.getHeaderString("Sec-Fetch-Site");
    boolean sameOrigin = "same-origin".equals(fetchSite);
    boolean explicitRequest = fetchSite == null && "1".equals(request.getHeaderString("X-Conan-Request"));
    if (!sameOrigin && !explicitRequest) {
      request.abortWith(Response.status(Response.Status.FORBIDDEN).type(MediaType.APPLICATION_JSON)
          .entity(new ErrorResponse("Yêu cầu ghi dữ liệu phải được gửi từ Nhà sách Conan.", "CSRF_REJECTED")).build());
    }
  }
}
