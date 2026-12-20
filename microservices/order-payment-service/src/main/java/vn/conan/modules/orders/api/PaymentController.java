package vn.conan.modules.orders.api;

import io.quarkus.security.identity.SecurityIdentity;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.common.security.CurrentUser;
import vn.conan.modules.orders.application.PaymentReconciliationService;
import vn.conan.modules.orders.domain.PaymentTransactionEntity;

@Path("/api/payments")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Payments")
public class PaymentController {
  private final PaymentReconciliationService reconciliation;
  private final CurrentUser currentUser;
  private final SecurityIdentity identity;

  @Inject
  public PaymentController(
      PaymentReconciliationService reconciliation,
      CurrentUser currentUser,
      SecurityIdentity identity) {
    this.reconciliation = reconciliation;
    this.currentUser = currentUser;
    this.identity = identity;
  }

  @POST
  @Path("/webhook/sepay")
  @PermitAll
  public SepayWebhookResponse sepayWebhook(
      @HeaderParam("X-SePay-Timestamp") String timestamp,
      @HeaderParam("X-SePay-Signature") String signature,
      String rawBody) {
    return reconciliation.handleSepayWebhook(timestamp, signature, rawBody);
  }

  @GET
  @Path("/admin/reconciliation")
  @RolesAllowed({"admin", "staff"})
  public List<ReconciliationItemResponse> listReconciliation() {
    return reconciliation.listReconciliation();
  }

  @GET
  @Path("/admin/transactions")
  @RolesAllowed({"admin", "staff"})
  public List<PaymentTransactionEntity> recentTransactions(@QueryParam("limit") @DefaultValue("50") int limit) {
    return reconciliation.recentTransactions(limit);
  }

  @POST
  @Path("/admin/{orderId}/reconcile")
  @RolesAllowed({"admin", "staff"})
  public ReconciliationItemResponse reconcile(
      @PathParam("orderId") String orderId,
      @Valid ReconcileActionRequest request) {
    return reconciliation.reconcile(orderId, request, currentUser.subject(), identity.hasRole("admin"));
  }
}
