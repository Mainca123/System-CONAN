package vn.conan.modules.orders.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.domain.StockLogType;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.ReconcileActionRequest;
import vn.conan.modules.orders.api.ReconciliationItemResponse;
import vn.conan.modules.orders.api.SepayWebhookResponse;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.OrderStatusHistoryEntity;
import vn.conan.modules.orders.domain.PaymentEntity;
import vn.conan.modules.orders.domain.PaymentReconciliation;
import vn.conan.modules.orders.domain.PaymentStatus;
import vn.conan.modules.orders.domain.PaymentTransactionEntity;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.infrastructure.OrderRepository;
import vn.conan.modules.orders.infrastructure.OrderStatusHistoryRepository;
import vn.conan.modules.orders.infrastructure.PaymentRepository;
import vn.conan.modules.orders.infrastructure.PaymentTransactionRepository;
import vn.conan.modules.orders.infrastructure.SepayWebhookAuthenticator;

@ApplicationScoped
public class PaymentReconciliationServiceImpl implements PaymentReconciliationService {
  private static final Pattern ORDER_CODE_PATTERN = Pattern.compile("\\b(DH\\d{8}-\\d{4})\\b", Pattern.CASE_INSENSITIVE);
  private static final TypeReference<List<OrderLineResponse>> ORDER_LINES = new TypeReference<>() {};
  private static final long MAX_AMOUNT = 1_000_000_000_000_000L;

  private final SepayWebhookAuthenticator authenticator;
  private final OrderRepository orders;
  private final PaymentRepository payments;
  private final PaymentTransactionRepository transactions;
  private final OrderStatusHistoryRepository histories;
  private final CatalogRepository books;
  private final SkuRepository inventory;
  private final CatalogService catalog;
  private final VoucherService voucherService;
  private final ObjectMapper json;

  @Inject
  public PaymentReconciliationServiceImpl(
      SepayWebhookAuthenticator authenticator,
      OrderRepository orders,
      PaymentRepository payments,
      PaymentTransactionRepository transactions,
      OrderStatusHistoryRepository histories,
      CatalogRepository books,
      SkuRepository inventory,
      CatalogService catalog,
      VoucherService voucherService,
      ObjectMapper json) {
    this.authenticator = authenticator;
    this.orders = orders;
    this.payments = payments;
    this.transactions = transactions;
    this.histories = histories;
    this.books = books;
    this.inventory = inventory;
    this.catalog = catalog;
    this.voucherService = voucherService;
    this.json = json;
  }

  @Override
  @Transactional
  public SepayWebhookResponse handleSepayWebhook(String timestampHeader, String signatureHeader, String rawBody) {
    String source = authenticator.verifyAndSource(timestampHeader, signatureHeader, rawBody);
    JsonNode root;
    try {
      root = json.readTree(rawBody == null ? "{}" : rawBody);
    } catch (JsonProcessingException e) {
      throw new BusinessException(400, "Payload webhook không phải JSON hợp lệ.");
    }

    if ("out".equalsIgnoreCase(root.path("transferType").asText(""))) {
      return new SepayWebhookResponse("IGNORED_OUTGOING", null, null, null, 0);
    }

    String txnId = textOf(root, "id", "transactionId", "referenceCode");
    if (txnId.isBlank() || txnId.length() > 100) {
      throw new BusinessException(400, "Thiếu transactionId trong webhook.");
    }

    long amount = root.path("transferAmount").asLong(root.path("amount").asLong(-1));
    if (amount < 1 || amount > MAX_AMOUNT) {
      throw new BusinessException(400, "Số tiền giao dịch không hợp lệ.");
    }

    String orderCode = extractOrderCode(root);
    Instant now = Instant.now();

    Optional<PurchaseEntity> orderOpt = orders.lockByOrderCode(orderCode);
    if (orderOpt.isEmpty()) {
      Optional<PaymentTransactionEntity> existing = transactions.findByTransactionId(txnId);
      if (existing.isPresent()) {
        return new SepayWebhookResponse("DUPLICATE", txnId, existing.get().getOrderId(), orderCode, existing.get().getReceivedTotal());
      }
      transactions.persist(new PaymentTransactionEntity(
          txnId, source, amount, orderCode, null, "UNMATCHED", null, 0, now));
      return new SepayWebhookResponse("UNMATCHED", txnId, null, orderCode, 0);
    }

    PurchaseEntity order = orderOpt.get();
    PaymentEntity payment = payments.findByOrderId(order.getId())
        .orElseGet(() -> {
          PaymentEntity created = new PaymentEntity(order.getId(), order.getPayment(), PaymentStatus.PENDING, order.getTotal(), now);
          payments.persist(created);
          return created;
        });

    Optional<PaymentTransactionEntity> existingTxn = transactions.findByTransactionId(txnId);
    if ((existingTxn.isPresent() && existingTxn.get().getOrderId() != null)
        || payment.knowsTransaction(txnId)) {
      return new SepayWebhookResponse("DUPLICATE", txnId, order.getId(), order.getOrderCode(), payment.getReceivedAmount());
    }

    payment.addReceived(amount, now);
    long got = payment.getReceivedAmount();
    long due = order.getTotal();

    String outcome;
    if (payment.getStatus() == PaymentStatus.PAID) {
      outcome = "EXTRA_AFTER_PAID";
      payment.appendNote("TXN=" + txnId + " EXTRA=" + amount);
    } else if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.EXPIRED) {
      outcome = "LATE_AFTER_CANCEL";
      payment.setStatus(PaymentStatus.REFUND_PENDING);
      payment.appendNote("TXN=" + txnId + " LATE=" + amount);
    } else if (order.getStatus() != OrderStatus.PENDING) {
      outcome = "WRONG_STATE";
      payment.appendNote("TXN=" + txnId + " WRONG_STATE=" + order.getStatus());
    } else if (got < due) {
      outcome = "UNDERPAID";
      payment.appendNote("TXN=" + txnId + " UNDERPAID=" + got + "/" + due);
    } else if (got > due) {
      outcome = "OVERPAID";
      payment.appendNote("TXN=" + txnId + " OVERPAID=" + got + "/" + due);
    } else if (!ensureInventoryReserved(order)) {
      outcome = "OUT_OF_STOCK";
      payment.appendNote("TXN=" + txnId + " OUT_OF_STOCK");
    } else {
      outcome = "PAID";
      payment.setStatus(PaymentStatus.PAID);
      payment.setTransactionId(txnId);
      payment.appendNote("TXN=" + txnId + " PAID=" + got);
      OrderStatus oldStatus = order.getStatus();
      order.finish(OrderStatus.CONFIRMED, order.getTotal(), order.getLinesJson());
      histories.persist(new OrderStatusHistoryEntity(
          order.getId(), oldStatus, OrderStatus.CONFIRMED, "sepay-webhook",
          "Thanh toán đủ qua SePay (" + txnId + ")", now));
    }

    if (existingTxn.isPresent()) {
      existingTxn.get().setOrderId(order.getId());
    } else {
      transactions.persist(new PaymentTransactionEntity(
          txnId, source, amount, orderCode, order.getId(), outcome,
          order.getStatus().name(), got, now));
    }
    return new SepayWebhookResponse(outcome, txnId, order.getId(), order.getOrderCode(), got);
  }

  @Override
  @Transactional
  public List<ReconciliationItemResponse> listReconciliation() {
    List<PaymentEntity> allPayments = payments.listAllOrdered();
    List<ReconciliationItemResponse> result = new ArrayList<>(allPayments.size());
    for (PaymentEntity p : allPayments) {
      PurchaseEntity order = orders.findByIdOptional(p.getOrderId()).orElse(null);
      PaymentReconciliation.State state = PaymentReconciliation.derive(order, p);
      result.add(toItem(order, p, state));
    }
    return result;
  }

  @Override
  @Transactional
  public List<PaymentTransactionEntity> recentTransactions(int limit) {
    return transactions.recent(limit);
  }

  @Override
  @Transactional
  public ReconciliationItemResponse reconcile(String orderId, ReconcileActionRequest request, String actor, boolean isAdmin) {
    if (request == null || request.action() == null) {
      throw new BusinessException(400, "Thiếu hành động đối soát.");
    }
    PurchaseEntity order = orders.lockById(orderId)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng."));
    PaymentEntity payment = payments.findByOrderId(orderId)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy thông tin thanh toán."));

    String action = request.action().strip().toUpperCase(Locale.ROOT);
    PaymentReconciliation.State currentState = PaymentReconciliation.derive(order, payment);
    Instant now = Instant.now();
    String noteSuffix = request.note() == null || request.note().isBlank() ? "" : " (" + request.note().strip() + ")";

    switch (action) {
      case "WAIT_TOP_UP" -> {
        if (currentState != PaymentReconciliation.State.UNDERPAID) {
          throw new BusinessException(409, "Chỉ áp dụng chờ bù tiền khi đơn đang thiếu tiền.");
        }
        payment.appendNote("WAIT_TOP_UP by " + actor + noteSuffix);
      }
      case "ACCEPT" -> {
        if (currentState == PaymentReconciliation.State.OVERPAID && !isAdmin) {
          throw new BusinessException(403, "Chấp nhận đơn chuyển thừa tiền yêu cầu quyền Admin.");
        }
        if (currentState != PaymentReconciliation.State.UNDERPAID
            && currentState != PaymentReconciliation.State.OVERPAID
            && currentState != PaymentReconciliation.State.NEEDS_REVIEW) {
          throw new BusinessException(409, "Trạng thái đối soát hiện tại không thể chấp nhận.");
        }
        if (order.getStatus() == OrderStatus.PENDING) {
          if (!ensureInventoryReserved(order)) {
            throw new BusinessException(409, "Không đủ tồn kho để xác nhận đơn.");
          }
          order.finish(OrderStatus.CONFIRMED, order.getTotal(), order.getLinesJson());
          histories.persist(new OrderStatusHistoryEntity(
              order.getId(), OrderStatus.PENDING, OrderStatus.CONFIRMED, actor, "Đối soát chấp nhận thanh toán" + noteSuffix, now));
        }
        payment.setStatus(PaymentStatus.PAID);
        payment.appendNote("ACCEPTED by " + actor + noteSuffix);
      }
      case "CANCEL_FOR_REFUND" -> {
        if (order.getStatus() == OrderStatus.PENDING || order.getStatus() == OrderStatus.CONFIRMED) {
          releaseInventoryIfReserved(order, actor);
          OrderStatus oldStatus = order.getStatus();
          order.markCancelled();
          voucherService.refundIfApplied(order);
          histories.persist(new OrderStatusHistoryEntity(
              order.getId(), oldStatus, OrderStatus.CANCELLED, actor, "Hủy đơn để hoàn tiền đối soát" + noteSuffix, now));
        }
        if (payment.getReceivedAmount() > 0) {
          payment.setStatus(PaymentStatus.REFUND_PENDING);
        } else {
          payment.setStatus(PaymentStatus.FAILED);
        }
        payment.appendNote("CANCEL_FOR_REFUND by " + actor + noteSuffix);
      }
      case "REFUND_OUTSIDE" -> {
        if (payment.getStatus() != PaymentStatus.REFUND_PENDING) {
          throw new BusinessException(409, "Chỉ hoàn tiền ngoài khi thanh toán đang ở trạng thái REFUND_PENDING.");
        }
        payment.setStatus(PaymentStatus.REFUNDED);
        payment.appendNote("REFUND_OUTSIDE by " + actor + noteSuffix);
      }
      default -> throw new BusinessException(400, "Hành động đối soát không hợp lệ: " + action);
    }

    payment.setUpdatedAt(now);
    catalog.evictCache();
    return toItem(order, payment, PaymentReconciliation.derive(order, payment));
  }

  private boolean ensureInventoryReserved(PurchaseEntity order) {
    if (order.isInventoryReserved() || order.isInventoryDeducted()) {
      return true;
    }
    List<OrderLineResponse> lines = readLines(order);
    List<Integer> skuIds = lines.stream().map(OrderLineResponse::sku).distinct().sorted().toList();
    if (skuIds.isEmpty()) return true;
    for (int bookId : inventory.bookIdsForSkus(skuIds).stream().distinct().sorted().toList()) {
      if (books.lockActive(bookId).isEmpty()) return false;
    }
    Map<Integer, SkuEntity> locked = new LinkedHashMap<>();
    for (OrderLineResponse line : lines) {
      SkuEntity sku = inventory.lockStock(line.sku()).orElse(null);
      if (sku == null || sku.getAvailable() < line.qty()) {
        return false;
      }
      locked.put(line.sku(), sku);
    }
    for (OrderLineResponse line : lines) {
      SkuEntity sku = locked.get(line.sku());
      sku.reserve(line.qty());
      catalog.recordStockLog(
          sku.getBook().getId(), sku.getId(), order.getId(),
          StockLogType.RESERVE, 0, sku.getOnHand(), "sepay-webhook", "Giữ kho khi đối soát thanh toán");
    }
    order.setInventoryReserved(true);
    return true;
  }

  private void releaseInventoryIfReserved(PurchaseEntity order, String actor) {
    if (!order.isInventoryReserved()) return;
    List<OrderLineResponse> lines = readLines(order);
    List<Integer> skuIds = lines.stream().map(OrderLineResponse::sku).distinct().sorted().toList();
    for (int bookId : inventory.bookIdsForSkus(skuIds).stream().distinct().sorted().toList()) {
      books.lockActive(bookId);
    }
    for (OrderLineResponse line : lines) {
      inventory.lockStock(line.sku()).ifPresent(sku -> {
        sku.releaseReserved(line.qty());
        catalog.recordStockLog(
            sku.getBook().getId(), sku.getId(), order.getId(),
            StockLogType.CANCEL_RESTORE, 0, sku.getOnHand(), actor, "Nhả giữ kho do hủy đối soát");
      });
    }
  }

  private List<OrderLineResponse> readLines(PurchaseEntity order) {
    try {
      return json.readValue(order.getLinesJson(), ORDER_LINES);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot read order lines", e);
    }
  }

  private static String extractOrderCode(JsonNode root) {
    for (String field : List.of("orderCode", "code", "content", "description")) {
      String raw = root.path(field).asText("").strip();
      if (raw.isEmpty()) continue;
      Matcher m = ORDER_CODE_PATTERN.matcher(raw);
      if (m.find()) {
        return m.group(1).toUpperCase(Locale.ROOT);
      }
    }
    return textOf(root, "orderCode", "code");
  }

  private static String textOf(JsonNode root, String... fields) {
    for (String f : fields) {
      String val = root.path(f).asText("").strip();
      if (!val.isEmpty()) return val;
    }
    return "";
  }

  private static ReconciliationItemResponse toItem(
      PurchaseEntity order, PaymentEntity p, PaymentReconciliation.State state) {
    return new ReconciliationItemResponse(
        p.getOrderId(),
        order == null ? null : order.getOrderCode(),
        order == null ? null : order.getOwner(),
        order == null ? null : order.getStatus(),
        p.getMethod(),
        p.getStatus(),
        state,
        p.getAmount(),
        p.getReceivedAmount(),
        p.getTransactionId(),
        p.getReconciliationNote(),
        order == null ? null : order.getPaymentDeadline(),
        p.getUpdatedAt());
  }
}
