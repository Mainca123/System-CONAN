package vn.conan.common.internal;

import java.util.List;

public record InternalReserveRequest(String orderId, String userId, List<StockItem> items) {}
