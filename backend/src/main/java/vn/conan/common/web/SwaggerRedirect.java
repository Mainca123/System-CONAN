package vn.conan.common.web;

import jakarta.ws.rs.GET;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.Response;
import java.net.URI;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.openapi.annotations.Operation;

@Path("/api/swagger-ui")
public class SwaggerRedirect {
  @ConfigProperty(name = "quarkus.swagger-ui.enabled", defaultValue = "true")
  boolean swaggerEnabled;

  @GET
  @Operation(hidden = true)
  public Response redirect() {
    if (!swaggerEnabled) throw new NotFoundException();
    return Response.status(308).location(URI.create("/q/swagger-ui/")).build();
  }
}
