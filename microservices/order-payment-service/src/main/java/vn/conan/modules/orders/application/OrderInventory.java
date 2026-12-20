package vn.conan.modules.orders.application;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.rest.client.inject.RestClient;
import vn.conan.common.domain.BusinessException;
import vn.conan.common.internal.*;
import vn.conan.modules.orders.api.*;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.infrastructure.CatalogClient;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@ApplicationScoped
public class OrderInventory {
  @Inject @RestClient CatalogClient client;
  @Inject OrderEvents events;
  @Inject StockCommands commands;

  public static Map<Integer,Integer> quantities(List<CheckoutRequest.Line> items) {
    if (items == null || items.isEmpty()) throw new BusinessException(400, "Giỏ hàng trống.");
    Map<Integer,Integer> qty = new LinkedHashMap<>();
    for (var line : items) {
      if (line == null || line.sku() < 1 || line.qty() < 1 || line.qty() > 99) throw new BusinessException(400, "Invalid cart line");
      qty.merge(line.sku(), line.qty(), Math::addExact);
    }
    return qty;
  }

  public static List<StockItem> items(Map<Integer,Integer> quantities) {
    return quantities.entrySet().stream().map(e -> new StockItem(e.getKey(), e.getValue())).toList();
  }

  public static Map<Integer,InternalSkuQuote> bySku(List<InternalSkuQuote> rows) {
    return rows.stream().collect(Collectors.toMap(InternalSkuQuote::skuId, Function.identity()));
  }

  public Map<Integer,InternalSkuQuote> quote(Map<Integer,Integer> quantities) {
    return bySku(client.quote(new InternalCatalogQuoteRequest(items(quantities))).items());
  }

  public static List<StockItem> lines(List<OrderLineResponse> lines) {
    return lines.stream().map(l -> new StockItem(l.sku(), l.qty())).toList();
  }

  public InternalReserveResponse reserve(PurchaseEntity order, List<StockItem> items) {
    if (order.getOrderCode() != null) commands.deliver(order.getId());
    return client.reserve(new InternalReserveRequest(order.getId(), order.getOwner(), items));
  }

  public void commit(PurchaseEntity order, List<OrderLineResponse> lines) {
    commands.submit(StockCommands.Action.COMMIT, new InternalStockMutationRequest(order.getId(), "staff", "Shipment", lines(lines)));
  }

  public void release(PurchaseEntity order, List<OrderLineResponse> lines, String actor, String reason) {
    commands.submit(StockCommands.Action.RELEASE, new InternalStockMutationRequest(order.getId(), actor, reason, lines(lines)));
  }

  public void restock(PurchaseEntity order, List<OrderLineResponse> lines, String actor) {
    commands.submit(StockCommands.Action.RESTOCK, new InternalStockMutationRequest(order.getId(), actor, "Return approved", lines(lines)));
  }

  public void event(String type, PurchaseEntity order, List<OrderLineResponse> lines, String actor, String reason) {
    events.enqueue("order." + type, new OrderEvent("ORDER_" + type.toUpperCase(Locale.ROOT), order.getId(),
        order.getOrderCode(), actor, order.getTotal(), reason, lines(lines)));
  }
}
