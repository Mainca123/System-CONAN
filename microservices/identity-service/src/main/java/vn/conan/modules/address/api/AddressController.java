package vn.conan.modules.address.api;

import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.address.application.AddressService;

@Path("/api/addresses")
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Addresses")
public class AddressController {
  @Inject AddressService addresses;

  @GET
  @Path("/provinces")
  public List<ProvinceResponse> provinces() {
    return addresses.provinces();
  }

  @GET
  @Path("/provinces/{code}/wards")
  public List<WardResponse> wards(@PathParam("code") String code) {
    return addresses.wards(code);
  }

  @GET
  @Path("/wards/{code}/localities")
  public List<String> localities(@PathParam("code") String code) {
    return addresses.localities(code);
  }
}
