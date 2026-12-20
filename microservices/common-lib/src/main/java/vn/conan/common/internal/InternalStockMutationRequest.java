package vn.conan.common.internal;

import java.util.List;

public record InternalStockMutationRequest(String orderId, String actor, String reason, List<StockItem> items) {}
