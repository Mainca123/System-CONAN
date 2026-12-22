package vn.conan.modules.orders.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.time.*;
import java.util.*;
import vn.conan.common.internal.OrderBusinessMetricsResponse;
import vn.conan.common.internal.OrderBusinessMetricsResponse.TopBook;
import vn.conan.common.security.InternalEndpoint;
import vn.conan.modules.orders.domain.*;
import vn.conan.modules.orders.infrastructure.*;

@Path("/internal/orders")
@InternalEndpoint
@Produces(MediaType.APPLICATION_JSON)
public class InternalOrdersResource {
  private static final Set<OrderStatus> REVENUE = EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.SHIPPED,
      OrderStatus.DELIVERED, OrderStatus.COMPLETED);
  @Inject OrderRepository orders;
  @Inject PaymentRepository payments;
  @Inject ReturnRequestRepository returns;
  @Inject PaymentTransactionRepository transactions;
  @Inject ObjectMapper json;

  @GET @Path("business-metrics") @Transactional
  public OrderBusinessMetricsResponse metrics() throws JsonProcessingException {
    var all = orders.all();
    var byId = new HashMap<String,PurchaseEntity>();
    var counts = new EnumMap<OrderStatus,Long>(OrderStatus.class);
    var top = new HashMap<String,TopBook>();
    long revenue = 0, todayRevenue = 0;
    var zone = ZoneId.of("Asia/Ho_Chi_Minh");
    var today = LocalDate.now(zone);
    for (var order : all) {
      byId.put(order.getId(), order);
      counts.merge(order.getStatus(), 1L, Long::sum);
      if (!REVENUE.contains(order.getStatus())) continue;
      revenue += order.getTotal();
      if (order.getCreated().atZone(zone).toLocalDate().equals(today)) todayRevenue += order.getTotal();
      List<OrderLineResponse> lines = json.readValue(order.getLinesJson(), new TypeReference<>() {});
      for (var line : lines) {
        if (line.title() == null || line.price() == null) continue;
        var sold = new TopBook(line.title(), line.qty(), (long) line.price() * line.qty());
        top.merge(line.title(), sold, (a,b) -> new TopBook(a.title(), a.unitsSold()+b.unitsSold(), a.revenue()+b.revenue()));
      }
    }
    long outstanding = payments.listAll().stream().filter(p -> PaymentReconciliation.awaiting(byId.get(p.getOrderId()), p)
        || p.getStatus() == PaymentStatus.REFUND_PENDING).count() + transactions.count("orderId is null");
    var bestsellers = top.values().stream().sorted(Comparator.comparingLong(TopBook::unitsSold).reversed()
        .thenComparing(TopBook::title)).limit(10).toList();
    var byStatus = new LinkedHashMap<String, Long>();
    for (var status : OrderStatus.values()) byStatus.put(status.name(), counts.getOrDefault(status, 0L));
    return new OrderBusinessMetricsResponse(all.size(), counts.getOrDefault(OrderStatus.CONFIRMED, 0L),
        counts.getOrDefault(OrderStatus.PENDING, 0L), counts.getOrDefault(OrderStatus.CANCELLED, 0L),
        counts.getOrDefault(OrderStatus.COMPLETED, 0L), revenue, todayRevenue, outstanding,
        returns.count("status", ReturnStatus.PENDING), bestsellers, byStatus);
  }
}
