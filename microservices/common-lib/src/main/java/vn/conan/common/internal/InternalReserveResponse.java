package vn.conan.common.internal;

import java.util.List;

public record InternalReserveResponse(boolean reserved, String reason, List<InternalSkuQuote> items) {}
