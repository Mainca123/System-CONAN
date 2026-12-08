package vn.conan.modules.orders.api;

import java.time.Instant;
import java.util.List;
import vn.conan.modules.orders.domain.OrderStatus;

public record OrderResponse(
    String id, String owner, String recipient, String address, String phone, String payment,
    OrderStatus status, long total, List<OrderLineResponse> items, Instant created) {}
