package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.PaymentReconciliation;
import vn.conan.modules.orders.domain.PaymentStatus;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ReconciliationItemResponse(
    String orderId,
    String orderCode,
    String owner,
    OrderStatus orderStatus,
    String method,
    PaymentStatus paymentStatus,
    PaymentReconciliation.State reconciliationState,
    long expectedAmount,
    long receivedAmount,
    String transactionId,
    String reconciliationNote,
    Instant paymentDeadline,
    Instant updatedAt) {}
