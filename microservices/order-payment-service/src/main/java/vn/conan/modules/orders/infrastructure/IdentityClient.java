package vn.conan.modules.orders.infrastructure;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.rest.client.annotation.ClientHeaderParam;
import org.eclipse.microprofile.rest.client.annotation.RegisterProvider;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;
import vn.conan.common.internal.*;

@ApplicationScoped
@Consumes(MediaType.APPLICATION_JSON)
@Produces(MediaType.APPLICATION_JSON)
@RegisterProvider(InternalClientErrors.class)
@RegisterRestClient(configKey = "identity")
@ClientHeaderParam(name = "X-Internal-Auth", value = "${conan.internal.secret}")
@Path("/internal/address")
public interface IdentityClient {
  @POST @Path("validate")
  AddressValidateResponse validate(AddressValidateRequest request);
}
