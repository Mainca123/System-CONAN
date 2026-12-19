package vn.conan.modules.assistant.application;

import static vn.conan.common.domain.Validation.required;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import vn.conan.modules.assistant.api.BusinessAssistantResponse;
import vn.conan.modules.assistant.domain.BusinessQuestionParser;
import vn.conan.modules.assistant.infrastructure.AssistantThrottle;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.PaymentEntity;
import vn.conan.modules.orders.domain.PaymentReconciliation;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.infrastructure.OrderRepository;
import vn.conan.modules.orders.infrastructure.PaymentRepository;

@ApplicationScoped
public class AdminBusinessAssistantServiceImpl implements AdminBusinessAssistantService {
  private static final int LOW_STOCK_THRESHOLD = 5;

  private final OrderRepository orders;
  private final SkuRepository skus;
  private final PaymentRepository payments;
  private final AssistantThrottle throttle;

  @Inject
  public AdminBusinessAssistantServiceImpl(
      OrderRepository orders,
      SkuRepository skus,
      PaymentRepository payments,
      AssistantThrottle throttle) {
    this.orders = orders;
    this.skus = skus;
    this.payments = payments;
    this.throttle = throttle;
  }

  @Override
  @Transactional
  public BusinessAssistantResponse ask(String adminSubject, String question) {
    String q = required(question, 500);
    throttle.check("ADMIN:" + adminSubject);
    BusinessQuestionParser.BusinessIntent intent = BusinessQuestionParser.classify(q);

    return switch (intent) {
      case REFUSE_WRITE -> new BusinessAssistantResponse(
          "Từ chối: Trợ lý kinh doanh chỉ hỗ trợ truy vấn số liệu chỉ-đọc (read-only), không thực thi SQL hay chỉnh sửa dữ liệu.",
          intent.name(), Map.of(), true);
      case REFUSE_PRIVATE -> new BusinessAssistantResponse(
          "Từ chối: Không cung cấp thông tin cá nhân (PII), mật khẩu, email hay số điện thoại khách hàng.",
          intent.name(), Map.of(), true);
      case REFUSE_FORECAST -> new BusinessAssistantResponse(
          "Từ chối: Trợ lý chỉ tổng hợp số liệu thực tế hiện có trong hệ thống, không dự báo doanh số tương lai.",
          intent.name(), Map.of(), true);
      case REVENUE_SUMMARY -> revenueSummary();
      case ORDER_STATUS_BREAKDOWN -> orderStatusBreakdown();
      case INVENTORY_LOW_STOCK -> inventoryLowStock();
      case RECONCILIATION_SUMMARY -> reconciliationSummary();
      case UNKNOWN -> new BusinessAssistantResponse(
          "Mình có thể thống kê: (1) Doanh thu & tổng đơn hợp lệ, (2) Phân bố trạng thái đơn hàng, (3) Tồn kho thấp / đang giữ hàng, (4) Tình trạng đối soát thanh toán.",
          intent.name(), Map.of(), false);
    };
  }

  private BusinessAssistantResponse revenueSummary() {
    List<PurchaseEntity> all = orders.all();
    long revenue = 0;
    long discount = 0;
    long validOrders = 0;
    for (PurchaseEntity o : all) {
      if (o.getStatus() == OrderStatus.CONFIRMED
          || o.getStatus() == OrderStatus.SHIPPED
          || o.getStatus() == OrderStatus.DELIVERED
          || o.getStatus() == OrderStatus.COMPLETED) {
        validOrders++;
        revenue += o.getTotal();
        discount += o.getDiscountTotal();
      }
    }
    Map<String, Object> metrics = new LinkedHashMap<>();
    metrics.put("validOrders", validOrders);
    metrics.put("totalOrders", all.size());
    metrics.put("revenueVnd", revenue);
    metrics.put("voucherDiscountVnd", discount);
    String answer = String.format(
        "Tổng số đơn hợp lệ: %d / %d đơn. Tổng doanh thu thực nhận: %,d đ (tổng giảm giá voucher: %,d đ).",
        validOrders, all.size(), revenue, discount);
    return new BusinessAssistantResponse(answer, "REVENUE_SUMMARY", metrics, false);
  }

  private BusinessAssistantResponse orderStatusBreakdown() {
    List<PurchaseEntity> all = orders.all();
    Map<OrderStatus, Long> counts = new EnumMap<>(OrderStatus.class);
    for (PurchaseEntity o : all) {
      counts.merge(o.getStatus(), 1L, Long::sum);
    }
    Map<String, Object> metrics = new LinkedHashMap<>();
    for (var entry : counts.entrySet()) {
      metrics.put(entry.getKey().name(), entry.getValue());
    }
    String answer = "Tổng số đơn hàng hiện có: " + all.size() + " đơn. Chi tiết theo trạng thái đã được tổng hợp bên dưới.";
    return new BusinessAssistantResponse(answer, "ORDER_STATUS_BREAKDOWN", metrics, false);
  }

  private BusinessAssistantResponse inventoryLowStock() {
    List<SkuEntity> all = skus.listActiveBookVariants();
    long totalOnHand = 0;
    long totalHeld = 0;
    long lowStockCount = 0;
    long outOfStockCount = 0;
    for (SkuEntity s : all) {
      totalOnHand += s.getOnHand();
      totalHeld += s.getHeld();
      int avail = s.getAvailable();
      if (avail == 0) outOfStockCount++;
      else if (avail <= LOW_STOCK_THRESHOLD) lowStockCount++;
    }
    Map<String, Object> metrics = new LinkedHashMap<>();
    metrics.put("activeSkus", all.size());
    metrics.put("totalOnHand", totalOnHand);
    metrics.put("totalHeld", totalHeld);
    metrics.put("outOfStockSkus", outOfStockCount);
    metrics.put("lowStockSkus", lowStockCount);
    String answer = String.format(
        "Tổng tồn kho vật lý: %d cuốn (đang giữ tạm: %d). Có %d SKU hết hàng và %d SKU sắp hết (<= %d cuốn).",
        totalOnHand, totalHeld, outOfStockCount, lowStockCount, LOW_STOCK_THRESHOLD);
    return new BusinessAssistantResponse(answer, "INVENTORY_LOW_STOCK", metrics, false);
  }

  private BusinessAssistantResponse reconciliationSummary() {
    List<PaymentEntity> allPayments = payments.listAllOrdered();
    Map<String, Long> byState = new LinkedHashMap<>();
    for (PaymentEntity p : allPayments) {
      PurchaseEntity order = orders.findByIdOptional(p.getOrderId()).orElse(null);
      String state = PaymentReconciliation.derive(order, p).name();
      byState.merge(state, 1L, Long::sum);
    }
    Map<String, Object> metrics = new LinkedHashMap<>(byState);
    metrics.put("totalPayments", allPayments.size());
    String answer = "Tổng số giao dịch thanh toán đang theo dõi: " + allPayments.size() + ".";
    return new BusinessAssistantResponse(answer, "RECONCILIATION_SUMMARY", metrics, false);
  }
}
