package vn.conan.modules.catalog.api;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.catalog.application.GenreService;

@Path("/api/catalog/genres")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Genres")
public class GenreController {
  private final GenreService genres;

  @Inject
  public GenreController(GenreService genres) {
    this.genres = genres;
  }

  @GET
  public List<GenreResponse> listPublic() {
    return genres.listPublic();
  }

  @GET
  @Path("/admin")
  @RolesAllowed({"admin", "staff"})
  public List<GenreResponse> listAll() {
    return genres.listAll();
  }

  @POST
  @RolesAllowed("admin")
  public Response create(@Valid GenreRequest request) {
    return Response.status(Response.Status.CREATED).entity(genres.create(request)).build();
  }

  @PUT
  @Path("/{id}")
  @RolesAllowed("admin")
  public GenreResponse update(@PathParam("id") int id, @Valid GenreRequest request) {
    return genres.update(id, request);
  }

  @PATCH
  @Path("/{id}/active")
  @RolesAllowed("admin")
  public GenreResponse setActive(@PathParam("id") int id, GenreActiveRequest request) {
    return genres.setActive(id, request != null && request.active());
  }

  @DELETE
  @Path("/{id}")
  @RolesAllowed("admin")
  public void delete(@PathParam("id") int id) {
    genres.delete(id);
  }
}
