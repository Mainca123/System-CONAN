package vn.conan.modules.orders.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jboss.logging.Logger;
import vn.conan.common.config.AppConfig;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.StockLogType;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.OrderStatusHistoryEntity;
import vn.conan.modules.orders.domain.PaymentEntity;
import vn.conan.modules.orders.domain.PaymentReconciliation;
import vn.conan.modules.orders.domain.PaymentStatus;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.infrastructure.OrderRepository;
import vn.conan.modules.orders.infrastructure.OrderStatusHistoryRepository;
import vn.conan.modules.orders.infrastructure.PaymentRepository;

@ApplicationScoped
public class PaymentDeadlineScheduler {
  private static final Logger LOG = Logger.getLogger(PaymentDeadlineScheduler.class);
  private static final TypeReference<List<OrderLineResponse>> ORDER_LINES = new TypeReference<>() {};

  private final OrderRepository orders;
  private final PaymentRepository payments;
  private final OrderStatusHistoryRepository histories;
  private final CatalogRepository books;
  private final SkuRepository inventory;
  private final CatalogService catalog;
  private final VoucherService voucherService;
  private final ObjectMapper json;
  private final AppConfig config;

  @Inject
  public PaymentDeadlineScheduler(
      OrderRepository orders,
      PaymentRepository payments,
      OrderStatusHistoryRepository histories,
      CatalogRepository books,
      SkuRepository inventory,
      CatalogService catalog,
      VoucherService voucherService,
      ObjectMapper json,
      AppConfig config) {
    this.orders = orders;
    this.payments = payments;
    this.histories = histories;
    this.books = books;
    this.inventory = inventory;
    this.catalog = catalog;
    this.voucherService = voucherService;
    this.json = json;
    this.config = config;
  }

  @Scheduled(every = "60s")
  @Transactional
  public void processExpiredPayments() {
    Instant now = Instant.now();
    int holdMinutes = config.payment().reconciliationHoldMinutes();
    List<PurchaseEntity> expired = orders.findExpiredPending(now);
    for (PurchaseEntity candidate : expired) {
      PurchaseEntity order = orders.lockById(candidate.getId()).orElse(null);
      if (order == null || order.getStatus() != OrderStatus.PENDING
          || order.getPaymentDeadline() == null
          || !now.isAfter(order.getPaymentDeadline())) {
        continue;
      }

      PaymentEntity payment = payments.findByOrderId(order.getId()).orElse(null);
      if (payment != null && payment.getStatus() == PaymentStatus.PAID) {
        continue;
      }

      if (PaymentReconciliation.awaiting(order, payment)) {
        // Keep order alive while reconciling; only release held stock after reconciliationHoldMinutes.
        if (order.isInventoryReserved()
            && now.isAfter(order.getPaymentDeadline().plus(holdMinutes, ChronoUnit.MINUTES))) {
          releaseReservedStock(order, "Nhả giữ kho do quá hạn giữ đối soát");
        }
        continue;
      }

      releaseReservedStock(order, "Nhả giữ kho do quá hạn thanh toán");
      order.finish(OrderStatus.EXPIRED, order.getTotal(), order.getLinesJson());
      order.setInventoryReserved(false);
      voucherService.refundIfApplied(order);
      if (payment != null && payment.getStatus() == PaymentStatus.PENDING) {
        payment.setStatus(PaymentStatus.FAILED);
        payment.setUpdatedAt(now);
      }
      histories.persist(new OrderStatusHistoryEntity(
          order.getId(), OrderStatus.PENDING, OrderStatus.EXPIRED, "scheduler", "Quá hạn thanh toán", now));
      catalog.evictCache();
      LOG.infof("Expired unpaid order %s (%s)", order.getId(), order.getOrderCode());
    }
  }

  private void releaseReservedStock(PurchaseEntity order, String note) {
    if (!order.isInventoryReserved()) return;
    List<OrderLineResponse> lines;
    try {
      lines = json.readValue(order.getLinesJson(), ORDER_LINES);
    } catch (JsonProcessingException e) {
      return;
    }
    List<Integer> skuIds = lines.stream().map(OrderLineResponse::sku).distinct().sorted().toList();
    for (int bookId : inventory.bookIdsForSkus(skuIds).stream().distinct().sorted().toList()) {
      books.lockActive(bookId);
    }
    for (OrderLineResponse line : lines) {
      inventory.lockStock(line.sku()).ifPresent(sku -> {
        sku.releaseReserved(line.qty());
        catalog.recordStockLog(
            sku.getBook().getId(), sku.getId(), order.getId(),
            StockLogType.CANCEL_RESTORE, 0, sku.getOnHand(), "scheduler", note);
      });
    }
    order.setInventoryReserved(false);
  }
}
