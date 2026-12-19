package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import vn.conan.modules.orders.domain.OrderStatus;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record OrderResponse(
    String id,
    String owner,
    String recipient,
    String address,
    String phone,
    String payment,
    OrderStatus status,
    long total,
    List<OrderLineResponse> items,
    Instant created,
    String voucherCode,
    long discountTotal,
    String orderCode,
    Instant paymentDeadline,
    Instant deliveredAt,
    Long receivedAmount,
    String reconciliationState) {

  public OrderResponse(
      String id, String owner, String recipient, String address, String phone, String payment,
      OrderStatus status, long total, List<OrderLineResponse> items, Instant created) {
    this(id, owner, recipient, address, phone, payment, status, total, items, created,
        null, 0L, null, null, null, null, null);
  }
}
