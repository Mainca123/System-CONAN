package vn.conan.modules.orders.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record SnapshotResponse(String token, List<LinePrice> lines, long subtotal) {
  public record LinePrice(int sku, int qty, int effectivePrice) {}
}
