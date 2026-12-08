package vn.conan.modules.auth.api;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.common.security.CurrentUser;
import vn.conan.modules.auth.application.AdminUserService;

@Path("/api/admin/users")
@RolesAllowed("admin")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Admin Users")
public class AdminUserController {
  private final AdminUserService adminUsers;
  private final CurrentUser currentUser;

  @Inject
  public AdminUserController(AdminUserService adminUsers, CurrentUser currentUser) {
    this.adminUsers = adminUsers;
    this.currentUser = currentUser;
  }

  @GET
  public List<AdminUserResponse> list() {
    return adminUsers.list();
  }

  @POST
  public Response create(AdminCreateUserRequest request) {
    return Response.status(Response.Status.CREATED).entity(adminUsers.create(request)).build();
  }

  @PATCH
  @Path("/{id}")
  public AdminUserResponse update(@PathParam("id") String id, AdminUpdateUserRequest request) {
    return adminUsers.update(currentUser.subject(), id, request);
  }

  @POST
  @Path("/{id}/reset-password")
  public MessageResponse resetPassword(
      @PathParam("id") String id, AdminResetPasswordRequest request) {
    return adminUsers.resetPassword(id, request);
  }
}
