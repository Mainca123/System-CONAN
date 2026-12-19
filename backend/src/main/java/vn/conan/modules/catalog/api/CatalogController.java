package vn.conan.modules.catalog.api;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.catalog.application.CatalogService;

@Path("/api/catalog")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Catalog")
public class CatalogController {
  private final CatalogService catalog;

  @Inject
  public CatalogController(CatalogService catalog) {
    this.catalog = catalog;
  }

  @GET
  public List<BookSummaryResponse> list() {
    return catalog.list();
  }

  @GET
  @Path("/{id}")
  public BookDetailResponse detail(@PathParam("id") int id) {
    return catalog.detail(id);
  }

  @POST
  @RolesAllowed({"admin", "staff"})
  public BookDetailResponse create(@Valid BookRequest request) {
    return catalog.create(request);
  }

  @PUT
  @Path("/{id}")
  @RolesAllowed({"admin", "staff"})
  public BookDetailResponse edit(@PathParam("id") int id, @Valid BookRequest request) {
    return catalog.edit(id, request);
  }

  @DELETE
  @Path("/{id}")
  @RolesAllowed({"admin", "staff"})
  public void archive(@PathParam("id") int id) {
    catalog.archive(id);
  }

  @POST
  @Path("/{id}/variants")
  @RolesAllowed({"admin", "staff"})
  public BookDetailResponse addVariant(@PathParam("id") int id, @Valid VariantRequest request) {
    return catalog.addVariant(id, request);
  }

  @POST
  @Path("/stock/{id}")
  @RolesAllowed({"admin", "staff"})
  public StockResponse stock(@PathParam("id") int id, StockAdjustmentRequest request) {
    return catalog.adjustStock(id, request);
  }

  @GET
  @Path("/stock-logs")
  @RolesAllowed({"admin", "staff"})
  public List<StockLogResponse> stockLogs(@QueryParam("limit") @DefaultValue("100") int limit) {
    return catalog.stockLogs(limit);
  }
}
