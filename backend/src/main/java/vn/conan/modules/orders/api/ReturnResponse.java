package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import vn.conan.modules.orders.domain.ReturnStatus;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ReturnResponse(
    int id,
    String orderId,
    String owner,
    String reason,
    ReturnStatus status,
    long refundAmount,
    String adminNote,
    Instant createdAt,
    Instant updatedAt) {}
