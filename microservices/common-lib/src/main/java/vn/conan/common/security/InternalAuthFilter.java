package vn.conan.common.security;

import jakarta.annotation.Priority;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.*;
import jakarta.ws.rs.core.*;
import jakarta.ws.rs.ext.Provider;
import vn.conan.common.dto.ErrorResponse;
import org.eclipse.microprofile.config.inject.ConfigProperty;

@Provider
@InternalEndpoint
@Priority(Priorities.AUTHENTICATION)
public class InternalAuthFilter implements ContainerRequestFilter {
  public static final String HEADER = "X-Internal-Auth";
  @ConfigProperty(name = "conan.internal.secret") String secret;

  @Override
  public void filter(ContainerRequestContext request) {
    if (!secret.equals(request.getHeaderString(HEADER))) {
      request.abortWith(Response.status(403).type(MediaType.APPLICATION_JSON_TYPE)
          .entity(new ErrorResponse("Internal authentication required", "FORBIDDEN")).build());
    }
  }
}
