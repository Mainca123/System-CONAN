package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record SepayWebhookResponse(
    String outcome,
    String transactionId,
    String orderId,
    String orderCode,
    long receivedTotal) {}
