package vn.conan.modules.orders.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jboss.logging.Logger;
import vn.conan.common.config.AppConfig;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.address.application.AddressService;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.PriceQuote;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.domain.StockLogType;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.OrderResponse;
import vn.conan.modules.orders.domain.Checkout;
import vn.conan.modules.orders.domain.OrderCodeGenerator;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.OrderStatusHistoryEntity;
import vn.conan.modules.orders.domain.PaymentEntity;
import vn.conan.modules.orders.domain.PaymentReconciliation;
import vn.conan.modules.orders.domain.PaymentStatus;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.VoucherCalculator;
import vn.conan.modules.orders.infrastructure.OrderMapper;
import vn.conan.modules.orders.infrastructure.OrderRepository;
import vn.conan.modules.orders.infrastructure.OrderStatusHistoryRepository;
import vn.conan.modules.orders.infrastructure.PaymentRepository;

@ApplicationScoped
public class OrderServiceImpl implements OrderService {
  private static final Logger LOG = Logger.getLogger(OrderServiceImpl.class);
  private static final TypeReference<List<OrderLineResponse>> ORDER_LINES = new TypeReference<>() {};

  private record LockedLine(SkuEntity sku, OrderLineResponse response) {}

  private final OrderRepository orders;
  private final CatalogRepository books;
  private final SkuRepository inventory;
  private final OrderMapper mapper;
  private final ObjectMapper json;
  private final AddressService addresses;
  private final CatalogService catalog;
  private final VoucherService voucherService;
  private final CheckoutSnapshotService snapshots;
  private final OrderStatusHistoryRepository histories;
  private final PaymentRepository payments;
  private final AppConfig config;
  private final MeterRegistry metrics;

  @Inject
  public OrderServiceImpl(
      OrderRepository orders,
      CatalogRepository books,
      SkuRepository inventory,
      OrderMapper mapper,
      ObjectMapper json,
      AddressService addresses,
      CatalogService catalog,
      VoucherService voucherService,
      CheckoutSnapshotService snapshots,
      OrderStatusHistoryRepository histories,
      PaymentRepository payments,
      AppConfig config,
      MeterRegistry metrics) {
    this.orders = orders;
    this.books = books;
    this.inventory = inventory;
    this.mapper = mapper;
    this.json = json;
    this.addresses = addresses;
    this.catalog = catalog;
    this.voucherService = voucherService;
    this.snapshots = snapshots;
    this.histories = histories;
    this.payments = payments;
    this.config = config;
    this.metrics = metrics;
  }

  @Override
  @Transactional
  public OrderResponse place(String owner, String key, CheckoutRequest request) {
    if (request == null) {
      throw new BusinessException(400, "Vui lòng nhập thông tin đơn hàng.");
    }
    if (owner == null || owner.isBlank() || owner.length() > 255) {
      throw new BusinessException(401, "Phiên đăng nhập không hợp lệ.");
    }
    key = key == null ? "" : key.strip();
    if (key.isEmpty() || key.length() > 80) {
      throw new BusinessException(400, "Idempotency-Key là bắt buộc và tối đa 80 ký tự.");
    }
    String voucherCode = request.voucherCode() == null ? null : request.voucherCode().strip();
    if (voucherCode != null && voucherCode.isEmpty()) voucherCode = null;

    Checkout checkout;
    try {
      String address = resolveAddress(request);
      checkout = mapper.toCommand(request, address).validated();
    } catch (IllegalArgumentException e) {
      throw new BusinessException(400, e.getMessage());
    }

    String id = UUID.randomUUID().toString();
    String hash = requestHash(checkout, voucherCode);
    String requestedLines = writeLines(checkout.items());
    orders.insertIfAbsent(id, owner, key, hash, checkout, requestedLines);
    var order = orders.findRequest(owner, key);
    if (!hash.equals(order.getRequestHash())) {
      throw new BusinessException(409, "Mã yêu cầu đã dùng cho giỏ hàng khác");
    }
    if (!id.equals(order.getId())) return view(order);

    // All inventory mutations lock books in ascending ID order, then SKUs in ascending ID order.
    var skuIds = checkout.items().stream().map(Checkout.Line::sku).toList();
    for (int bookId : inventory.bookIdsForSkus(skuIds).stream().distinct().sorted().toList()) {
      if (books.lockActive(bookId).isEmpty()) return outOfStock(order, requestedLines);
    }

    var lockedSkus = new ArrayList<SkuEntity>();
    var qtyBySku = new LinkedHashMap<Integer, Integer>();
    for (var line : checkout.items()) {
      var sku = inventory.lockStock(line.sku()).orElse(null);
      if (sku == null || sku.getAvailable() < line.qty()) {
        return outOfStock(order, requestedLines);
      }
      lockedSkus.add(sku);
      qtyBySku.put(sku.getId(), line.qty());
    }

    Map<Integer, PriceQuote> quotes = catalog.quoteSkus(lockedSkus);
    snapshots.verify(owner, request.snapshotToken(), qtyBySku, quotes);

    var lines = new ArrayList<LockedLine>();
    var voucherLines = new ArrayList<VoucherCalculator.LineItem>();
    long subtotal = 0;
    for (var sku : lockedSkus) {
      int qty = qtyBySku.get(sku.getId());
      PriceQuote quote = quotes.get(sku.getId());
      subtotal += (long) quote.effectivePrice() * qty;
      lines.add(new LockedLine(sku, mapper.toLine(sku, qty, quote)));
      voucherLines.add(new VoucherCalculator.LineItem(
          sku.getBook().getGenre(), quote.effectivePrice(), qty));
    }

    long finalTotal = subtotal;
    if (voucherCode != null) {
      VoucherService.AppliedVoucher applied = voucherService.validateAndCalculate(owner, voucherCode, voucherLines);
      voucherService.consumeForOrder(applied.voucher(), order.getId(), owner, applied.discount());
      order.applyVoucher(applied.voucher().getId(), applied.voucher().getCode(), applied.discount());
      finalTotal = applied.finalTotal();
    }

    catalog.claimPromotionsForOrder(order.getId(), owner, quotes, qtyBySku);

    for (var line : lines) {
      int qty = line.response().qty();
      line.sku().reserve(qty);
      catalog.recordStockLog(
          line.sku().getBook().getId(),
          line.sku().getId(),
          order.getId(),
          StockLogType.RESERVE,
          0,
          line.sku().getOnHand(),
          owner,
          "Giữ tồn kho cho đơn hàng");
    }
    order.setInventoryReserved(true);
    order.setInventoryDeducted(false);

    Instant now = Instant.now();
    String orderCode = OrderCodeGenerator.generate(now);
    for (int attempt = 0; attempt < 10 && orders.count("orderCode", orderCode) > 0; attempt++) {
      orderCode = OrderCodeGenerator.generate(now);
    }
    order.setOrderCode(orderCode);
    boolean awaitPayment = Boolean.TRUE.equals(request.awaitPayment());
    OrderStatus initialStatus = awaitPayment ? OrderStatus.PENDING : OrderStatus.CONFIRMED;
    if (awaitPayment) {
      order.setPaymentDeadline(now.plus(config.payment().deadlineMinutes(), ChronoUnit.MINUTES));
    }

    var snapshot = lines.stream().map(LockedLine::response).toList();
    order.finish(initialStatus, finalTotal, writeLines(snapshot));
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), OrderStatus.PENDING, initialStatus, owner, "Khởi tạo đơn hàng", now));

    PaymentStatus initialPaymentStatus = "COD".equals(checkout.payment())
        ? PaymentStatus.UNPAID
        : (awaitPayment ? PaymentStatus.PENDING : PaymentStatus.PAID);
    PaymentEntity paymentEntity = new PaymentEntity(
        order.getId(), checkout.payment(), initialPaymentStatus, finalTotal, now);
    payments.persist(paymentEntity);

    snapshots.consume(owner, request.snapshotToken());
    catalog.evictCache();
    metrics.counter("conan_orders_total", "status", initialStatus.name()).increment();
    LOG.infof("Order %s (%s) finished with status=%s payment=%s total=%d",
        order.getId(), order.getOrderCode(), initialStatus, checkout.payment(), finalTotal);
    return view(order, paymentEntity);
  }

  private String resolveAddress(CheckoutRequest request) {
    var details = request.addressDetails();
    if (details == null) return request.address();

    boolean completeDetails = hasText(details.provinceCode())
        && hasText(details.wardCode())
        && hasText(details.detail());
    if (completeDetails || !hasText(request.address())) {
      return addresses.resolve(details).formatted();
    }
    return request.address();
  }

  private static boolean hasText(String value) {
    return value != null && !value.isBlank();
  }

  @Override
  @Transactional
  public List<OrderResponse> history(String owner) {
    return orders.forOwner(owner).stream().map(this::view).toList();
  }

  @Override
  @Transactional
  public List<OrderResponse> adminList() {
    return orders.all().stream().map(this::view).toList();
  }

  @Override
  @Transactional
  public OrderResponse get(String owner, String id) {
    return orders.findOwned(owner, id).map(this::view)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy dữ liệu"));
  }

  @Override
  @Transactional
  public OrderResponse confirmReceived(String owner, String id) {
    var order = orders.lockById(id)
        .filter(o -> o.getOwner().equals(owner))
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng"));
    if (order.getStatus() == OrderStatus.COMPLETED) {
      return view(order);
    }
    if (!order.getStatus().canTransitionTo(OrderStatus.COMPLETED)) {
      throw new BusinessException(409, "Chỉ có thể xác nhận đã nhận hàng sau khi đơn đã được giao.");
    }
    Instant now = Instant.now();
    order.finish(OrderStatus.COMPLETED, order.getTotal(), order.getLinesJson());
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), OrderStatus.DELIVERED, OrderStatus.COMPLETED, owner, "Khách xác nhận đã nhận hàng", now));
    LOG.infof("Order %s confirmed received by owner %s", id, owner);
    return view(order);
  }

  @Override
  @Transactional
  public OrderResponse cancel(String owner, String id) {
    var order = orders.lockById(id)
        .filter(o -> o.getOwner().equals(owner))
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng"));
    return performCancel(order, owner);
  }

  @Override
  @Transactional
  public OrderResponse adminCancel(String id) {
    var order = orders.lockById(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng"));
    return performCancel(order, "admin");
  }

  private OrderResponse performCancel(PurchaseEntity order, String actor) {
    if (order.getStatus() == OrderStatus.CANCELLED) {
      return view(order);
    }
    if (!order.getStatus().canTransitionTo(OrderStatus.CANCELLED)) {
      throw new BusinessException(409, "Không thể hủy đơn hàng ở trạng thái " + order.getStatus());
    }

    List<OrderLineResponse> lines = readLines(order);
    boolean wasDeducted = order.isInventoryDeducted();
    boolean wasReserved = order.isInventoryReserved();

    if (wasDeducted || wasReserved) {
      List<Integer> skuIds = lines.stream().map(OrderLineResponse::sku).distinct().sorted().toList();
      if (!skuIds.isEmpty()) {
        for (int bookId : inventory.bookIdsForSkus(skuIds).stream().distinct().sorted().toList()) {
          books.lockActive(bookId);
        }
        Map<Integer, SkuEntity> locked = new LinkedHashMap<>();
        for (int skuId : skuIds) {
          inventory.lockStock(skuId).ifPresent(s -> locked.put(skuId, s));
        }
        for (OrderLineResponse line : lines) {
          SkuEntity sku = locked.get(line.sku());
          if (sku == null) continue;
          if (wasDeducted) {
            sku.restoreDeducted(line.qty());
            catalog.recordStockLog(
                sku.getBook().getId(), sku.getId(), order.getId(),
                StockLogType.CANCEL_RESTORE, line.qty(), sku.getOnHand(),
                actor, "Hoàn tồn kho vật lý do hủy đơn");
          } else if (wasReserved) {
            sku.releaseReserved(line.qty());
            catalog.recordStockLog(
                sku.getBook().getId(), sku.getId(), order.getId(),
                StockLogType.CANCEL_RESTORE, 0, sku.getOnHand(),
                actor, "Nhả giữ kho do hủy đơn");
          }
        }
      }
    }

    OrderStatus oldStatus = order.getStatus();
    order.markCancelled();
    voucherService.refundIfApplied(order);
    Instant now = Instant.now();
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), oldStatus, OrderStatus.CANCELLED, actor, "Hủy đơn hàng", now));
    payments.findByOrderId(order.getId()).ifPresent(p -> {
      if (p.getReceivedAmount() > 0 && p.getStatus() != PaymentStatus.REFUNDED) {
        p.setStatus(PaymentStatus.REFUND_PENDING);
      } else if (p.getStatus() == PaymentStatus.PENDING) {
        p.setStatus(PaymentStatus.FAILED);
      }
      p.setUpdatedAt(now);
    });
    catalog.evictCache();
    LOG.infof("Order %s cancelled by %s", order.getId(), actor);
    return view(order);
  }

  @Override
  @Transactional
  public void progress(String id, String next) {
    if (next == null) throw new BusinessException(400, "Thiếu trạng thái đơn hàng");
    var order = orders.lockById(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng"));

    Instant now = Instant.now();
    if ("SHIPPED".equals(next)) {
      if (!order.getStatus().canTransitionTo(OrderStatus.SHIPPED)) {
        throw new BusinessException(409, "Trạng thái đơn không hợp lệ");
      }
      if (!order.isInventoryDeducted()) {
        deductInventoryForShipment(order);
      }
      OrderStatus oldStatus = order.getStatus();
      order.finish(OrderStatus.SHIPPED, order.getTotal(), order.getLinesJson());
      histories.persist(new OrderStatusHistoryEntity(
          order.getId(), oldStatus, OrderStatus.SHIPPED, "staff", "Chuyển sang đang giao", now));
      catalog.evictCache();
      LOG.infof("Order %s progressed to SHIPPED", id);
      return;
    }

    if ("DELIVERED".equals(next)) {
      if (!order.getStatus().canTransitionTo(OrderStatus.DELIVERED)) {
        throw new BusinessException(409, "Trạng thái đơn không hợp lệ");
      }
      OrderStatus oldStatus = order.getStatus();
      order.setDeliveredAt(now);
      order.finish(OrderStatus.DELIVERED, order.getTotal(), order.getLinesJson());
      histories.persist(new OrderStatusHistoryEntity(
          order.getId(), oldStatus, OrderStatus.DELIVERED, "staff", "Đã giao hàng", now));
      LOG.infof("Order %s progressed to DELIVERED", id);
      return;
    }

    throw new BusinessException(409, "Trạng thái đơn không hợp lệ");
  }

  private void deductInventoryForShipment(PurchaseEntity order) {
    List<OrderLineResponse> lines = readLines(order);
    List<Integer> skuIds = lines.stream().map(OrderLineResponse::sku).distinct().sorted().toList();
    if (skuIds.isEmpty()) return;

    for (int bookId : inventory.bookIdsForSkus(skuIds).stream().distinct().sorted().toList()) {
      books.lockActive(bookId);
    }
    Map<Integer, SkuEntity> locked = new LinkedHashMap<>();
    for (int skuId : skuIds) {
      SkuEntity sku = inventory.lockStock(skuId)
          .orElseThrow(() -> new BusinessException(409, "Không tìm thấy SKU #" + skuId));
      locked.put(skuId, sku);
    }

    boolean wasReserved = order.isInventoryReserved();
    for (OrderLineResponse line : lines) {
      SkuEntity sku = locked.get(line.sku());
      if (wasReserved ? sku.getOnHand() < line.qty() : sku.getAvailable() < line.qty()) {
        throw new BusinessException(409, "Không đủ tồn kho để xuất đơn hàng.");
      }
    }
    for (OrderLineResponse line : lines) {
      SkuEntity sku = locked.get(line.sku());
      sku.confirmReserved(line.qty(), wasReserved);
      catalog.recordStockLog(
          sku.getBook().getId(), sku.getId(), order.getId(),
          StockLogType.EXPORT_ORDER, -line.qty(), sku.getOnHand(),
          "staff", "Xuất kho giao đơn hàng");
    }
    order.setInventoryReserved(false);
    order.setInventoryDeducted(true);
  }

  private String requestHash(Checkout checkout, String voucherCode) {
    try {
      byte[] content = json.writeValueAsBytes(Map.of(
          "checkout", checkout,
          "voucherCode", voucherCode == null ? "" : voucherCode));
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
    } catch (JsonProcessingException | NoSuchAlgorithmException e) {
      throw new IllegalStateException("Cannot compute checkout request hash", e);
    }
  }

  private OrderResponse outOfStock(PurchaseEntity order, String requestedLines) {
    order.finish(OrderStatus.OUT_OF_STOCK, 0, requestedLines);
    metrics.counter("conan_orders_total", "status", OrderStatus.OUT_OF_STOCK.name()).increment();
    LOG.infof("Order %s finished with status=OUT_OF_STOCK", order.getId());
    return view(order);
  }

  private String writeLines(List<?> lines) {
    try {
      return json.writeValueAsString(lines);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot store order lines", e);
    }
  }

  private List<OrderLineResponse> readLines(PurchaseEntity order) {
    try {
      return json.readValue(order.getLinesJson(), ORDER_LINES);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot read order lines", e);
    }
  }

  private OrderResponse view(PurchaseEntity order) {
    PaymentEntity payment = payments.findByOrderId(order.getId()).orElse(null);
    return view(order, payment);
  }

  private OrderResponse view(PurchaseEntity order, PaymentEntity payment) {
    Long received = payment == null ? null : payment.getReceivedAmount();
    String state = payment == null ? null : PaymentReconciliation.derive(order, payment).name();
    return mapper.toResponse(order, readLines(order), received, state);
  }
}
