package vn.conan.modules.orders.api;

import vn.conan.common.security.CurrentUser;

import io.quarkus.security.Authenticated;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.orders.application.CheckoutSnapshotService;
import vn.conan.modules.orders.application.OrderService;

@Path("/api/orders")
@Authenticated
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Orders")
public class OrdersController {
  private final OrderService orders;
  private final CheckoutSnapshotService snapshots;
  private final CurrentUser user;

  @Inject
  public OrdersController(OrderService orders, CheckoutSnapshotService snapshots, CurrentUser user) {
    this.orders = orders;
    this.snapshots = snapshots;
    this.user = user;
  }

  @POST
  @Path("/snapshot")
  public SnapshotResponse snapshot(List<CheckoutRequest.Line> items) {
    return snapshots.create(user.subject(), items);
  }

  @POST
  public OrderResponse checkout(@HeaderParam("Idempotency-Key") String key, CheckoutRequest request) {
    return orders.place(user.subject(), key, request);
  }

  @GET
  public List<OrderResponse> history() {
    return orders.history(user.subject());
  }

  @GET
  @Path("/{id}")
  public OrderResponse get(@PathParam("id") String id) {
    return orders.get(user.subject(), id);
  }

  @POST
  @Path("/{id}/confirm-received")
  public OrderResponse confirmReceived(@PathParam("id") String id) {
    return orders.confirmReceived(user.subject(), id);
  }

  @POST
  @Path("/{id}/cancel")
  public OrderResponse cancel(@PathParam("id") String id) {
    return orders.cancel(user.subject(), id);
  }

  @GET
  @Path("/admin")
  @RolesAllowed({"admin", "staff"})
  public List<OrderResponse> admin() {
    return orders.adminList();
  }

  @PATCH
  @Path("/admin/{id}")
  @RolesAllowed({"admin", "staff"})
  public void progress(@PathParam("id") String id, OrderStatusRequest request) {
    orders.progress(id, request == null ? null : request.status());
  }

  @POST
  @Path("/admin/{id}/cancel")
  @RolesAllowed({"admin", "staff"})
  public OrderResponse adminCancel(@PathParam("id") String id) {
    return orders.adminCancel(id);
  }
}
