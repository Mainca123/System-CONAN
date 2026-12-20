package vn.conan.modules.auth.api;

import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.*;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import vn.conan.common.internal.*;
import vn.conan.common.security.*;
import vn.conan.modules.auth.security.SessionToken;
import vn.conan.modules.auth.application.UserSessionService;
import vn.conan.modules.address.application.AddressService;
import vn.conan.common.internal.AddressDetails;

@Path("/internal")
@InternalEndpoint
@Produces(MediaType.APPLICATION_JSON)
public class InternalIdentityResource {
  @Inject UserSessionService sessions;
  @Inject AddressService addresses;
  @ConfigProperty(name = "conan.internal.secret") String secret;

  @GET @Path("/auth/introspect")
  public Response introspect(@CookieParam(SessionToken.COOKIE) String cookie) {
    var result = Response.ok().header(InternalAuthFilter.HEADER, secret).header("Cache-Control", "no-store");
    sessions.introspect(cookie).ifPresent(user -> result
        .header("X-User-Id", user.id()).header("X-User-Email", user.email())
        .header("X-User-Name", URLEncoder.encode(user.displayName(), StandardCharsets.UTF_8))
        .header("X-User-Role", user.role()));
    return result.build();
  }

  @POST @Path("/address/validate") @Consumes(MediaType.APPLICATION_JSON)
  public AddressValidateResponse validate(AddressValidateRequest input) {
    var address = input == null ? null : new AddressDetails(input.provinceCode(), input.wardCode(),
        input.locality(), input.addressDetail());
    return new AddressValidateResponse(addresses.resolve(address).formatted());
  }
}
