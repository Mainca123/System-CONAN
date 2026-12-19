package vn.conan.modules.orders.api;

import io.quarkus.security.Authenticated;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.common.security.CurrentUser;
import vn.conan.modules.orders.application.ReturnRequestService;

@Path("/api/returns")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Returns")
public class ReturnRequestController {
  private final ReturnRequestService returns;
  private final CurrentUser currentUser;

  @Inject
  public ReturnRequestController(ReturnRequestService returns, CurrentUser currentUser) {
    this.returns = returns;
    this.currentUser = currentUser;
  }

  @POST
  @Authenticated
  public ReturnResponse create(@Valid ReturnRequestDto request) {
    return returns.create(currentUser.subject(), request);
  }

  @GET
  @Path("/admin")
  @RolesAllowed({"admin", "staff"})
  public List<ReturnResponse> adminList() {
    return returns.adminList();
  }

  @POST
  @Path("/admin/{id}/approve")
  @RolesAllowed({"admin", "staff"})
  public ReturnResponse approve(@PathParam("id") int id, ReturnDecisionRequest request) {
    return returns.approve(id, request, currentUser.subject());
  }

  @POST
  @Path("/admin/{id}/reject")
  @RolesAllowed({"admin", "staff"})
  public ReturnResponse reject(@PathParam("id") int id, ReturnDecisionRequest request) {
    return returns.reject(id, request, currentUser.subject());
  }

  @POST
  @Path("/admin/{id}/refund")
  @RolesAllowed({"admin", "staff"})
  public ReturnResponse refund(@PathParam("id") int id, ReturnDecisionRequest request) {
    return returns.markRefunded(id, request, currentUser.subject());
  }
}
