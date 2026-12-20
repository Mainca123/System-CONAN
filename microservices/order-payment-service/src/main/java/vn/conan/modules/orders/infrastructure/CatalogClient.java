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
@RegisterRestClient(configKey = "catalog")
@ClientHeaderParam(name = "X-Internal-Auth", value = "${conan.internal.secret}")
@Path("/internal/catalog")
public interface CatalogClient {
  @POST @Path("quote")
  InternalCatalogQuoteResponse quote(InternalCatalogQuoteRequest request);

  @POST @Path("reserve")
  InternalReserveResponse reserve(InternalReserveRequest request);

  @POST @Path("commit")
  void commit(InternalStockMutationRequest request);

  @POST @Path("release")
  void release(InternalStockMutationRequest request);

  @POST @Path("restock")
  void restock(InternalStockMutationRequest request);
}
