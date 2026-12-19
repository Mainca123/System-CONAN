package vn.conan.modules.catalog.api;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.catalog.application.PromotionService;

@Path("/api/admin/promotions")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed({"admin", "staff"})
@Tag(name = "Promotions")
public class PromotionController {
  private final PromotionService promotions;

  @Inject
  public PromotionController(PromotionService promotions) {
    this.promotions = promotions;
  }

  @GET
  public List<PromotionResponse> list() {
    return promotions.list();
  }

  @POST
  public PromotionResponse create(@Valid PromotionRequest request) {
    return promotions.create(request);
  }

  @PUT
  @Path("/{id}")
  public PromotionResponse update(@PathParam("id") int id, @Valid PromotionRequest request) {
    return promotions.update(id, request);
  }

  @POST
  @Path("/{id}/activate")
  public PromotionResponse activate(@PathParam("id") int id) {
    return promotions.activate(id);
  }

  @POST
  @Path("/{id}/pause")
  public PromotionResponse pause(@PathParam("id") int id) {
    return promotions.pause(id);
  }
}
