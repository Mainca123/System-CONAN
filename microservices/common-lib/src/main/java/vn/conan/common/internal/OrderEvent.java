package vn.conan.common.internal;

import java.util.List;

public record OrderEvent(String eventType, String orderId, String orderCode, String actor, Long total,
    String reason, List<StockItem> items) {}
