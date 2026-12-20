package vn.conan.modules.catalog.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import vn.conan.modules.catalog.domain.StockLogType;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record StockLogResponse(
    int id,
    int bookId,
    int skuId,
    String orderId,
    StockLogType type,
    int quantity,
    int stockAfter,
    String performedBy,
    String note,
    Instant createdAt) {}
