package vn.conan.modules.orders.api;

import io.quarkus.security.Authenticated;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import java.util.Map;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.common.security.CurrentUser;
import vn.conan.modules.orders.application.VoucherService;

@Path("/api/vouchers")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Vouchers")
public class VoucherController {
  private final VoucherService vouchers;
  private final CurrentUser currentUser;

  @Inject
  public VoucherController(VoucherService vouchers, CurrentUser currentUser) {
    this.vouchers = vouchers;
    this.currentUser = currentUser;
  }

  @GET
  @Path("/wallet")
  @Authenticated
  public List<VoucherResponse> wallet() {
    return vouchers.wallet(currentUser.subject());
  }

  @POST
  @Path("/claim/{code}")
  @Authenticated
  public VoucherResponse claim(@PathParam("code") String code) {
    return vouchers.claim(currentUser.subject(), code);
  }

  @POST
  @Path("/preview")
  @Authenticated
  public VoucherPreviewResponse preview(VoucherPreviewRequest request) {
    return vouchers.preview(currentUser.subject(), request);
  }

  @GET
  @Path("/admin")
  @RolesAllowed({"admin", "staff"})
  public List<VoucherResponse> adminList() {
    return vouchers.adminList();
  }

  @POST
  @Path("/admin")
  @RolesAllowed({"admin"})
  public VoucherResponse create(@Valid VoucherRequest request) {
    return vouchers.create(request);
  }

  @PATCH
  @Path("/admin/{id}/active")
  @RolesAllowed({"admin"})
  public VoucherResponse toggleActive(@PathParam("id") int id, Map<String, Boolean> body) {
    boolean active = body != null && Boolean.TRUE.equals(body.get("active"));
    return vouchers.toggleActive(id, active);
  }

  @POST
  @Path("/admin/{id}/distribute")
  @RolesAllowed({"admin"})
  public VoucherResponse distribute(@PathParam("id") int id, @Valid DistributeVoucherRequest request) {
    return vouchers.distribute(id, request.owner());
  }
}
