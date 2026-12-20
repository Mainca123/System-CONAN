package vn.conan.modules.orders.domain;

/**
 * Pure domain logic deriving payment reconciliation state from Order + Payment.
 */
public final class PaymentReconciliation {
  public enum State {
    NOT_RECEIVED,
    UNDERPAID,
    OVERPAID,
    NEEDS_REVIEW,
    SETTLED,
    SETTLED_WITH_EXCESS,
    REFUND_PENDING,
    REFUNDED
  }

  private PaymentReconciliation() {}

  public static State derive(PurchaseEntity order, PaymentEntity payment) {
    if (payment == null) return State.NOT_RECEIVED;
    if (payment.getStatus() == PaymentStatus.REFUNDED) return State.REFUNDED;
    if (payment.getStatus() == PaymentStatus.REFUND_PENDING) return State.REFUND_PENDING;

    long got = payment.getReceivedAmount();
    long due = order != null ? order.getTotal() : payment.getAmount();

    if (payment.getStatus() == PaymentStatus.PAID) {
      return got > due ? State.SETTLED_WITH_EXCESS : State.SETTLED;
    }
    if (got <= 0) return State.NOT_RECEIVED;
    if (order != null && (order.getStatus() == OrderStatus.CANCELLED
        || order.getStatus() == OrderStatus.EXPIRED
        || order.getStatus() == OrderStatus.OUT_OF_STOCK)) {
      return State.NEEDS_REVIEW;
    }
    if (got < due) return State.UNDERPAID;
    if (got > due) return State.OVERPAID;
    return State.NEEDS_REVIEW;
  }

  public static boolean awaiting(PurchaseEntity order, PaymentEntity payment) {
    State state = derive(order, payment);
    return state == State.UNDERPAID || state == State.OVERPAID || state == State.NEEDS_REVIEW;
  }
}
