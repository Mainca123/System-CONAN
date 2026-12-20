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
import org.eclipse.microprofile.rest.client.inject.RestClient;
import vn.conan.modules.orders.infrastructure.IdentityClient;
import vn.conan.common.internal.*;

import org.jboss.logging.Logger;
import vn.conan.modules.orders.config.AppConfig;
import vn.conan.common.domain.BusinessException;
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

  @Inject CheckoutRecovery recovery;

  private final OrderRepository orders;
  private final OrderMapper mapper;
  private final ObjectMapper json;
  private final IdentityClient addresses;
  private final OrderInventory catalog;
  private final VoucherService voucherService;
  private final CheckoutSnapshotService snapshots;
  private final OrderStatusHistoryRepository histories;
  private final PaymentRepository payments;
  private final AppConfig config;
  private final MeterRegistry metrics;

  @Inject
  public OrderServiceImpl(
      OrderRepository orders,
      OrderMapper mapper,
      ObjectMapper json,
      @RestClient IdentityClient addresses,
      OrderInventory catalog,
      VoucherService voucherService,
      CheckoutSnapshotService snapshots,
      OrderStatusHistoryRepository histories,
      PaymentRepository payments,
      AppConfig config,
      MeterRegistry metrics) {
    this.orders = orders;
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
    String codeForHash = voucherCode == null ? "" : voucherCode;
    boolean awaitPayment = Boolean.TRUE.equals(request.awaitPayment());
    var fields = new LinkedHashMap<String,Object>();
    fields.put("checkout", checkout);
    fields.put("voucherCode", codeForHash);
    fields.put("awaitPayment", awaitPayment);
    String hash = requestHash(fields);
    String requestedLines = writeLines(checkout.items());
    orders.insertIfAbsent(id, owner, key, hash, checkout, requestedLines);
    var order = orders.findRequest(owner, key);
    if (!hash.equals(order.getRequestHash()) && !matchesLegacyHash(order.getRequestHash(), checkout, codeForHash)) {
      throw new BusinessException(409, "Mã yêu cầu đã dùng cho giỏ hàng khác");
    }
    if (!id.equals(order.getId())) return view(order);

    var qtyBySku = new LinkedHashMap<Integer,Integer>();
    checkout.items().forEach(line -> qtyBySku.put(line.sku(), line.qty()));
    var items = OrderInventory.items(qtyBySku);
    recovery.enlist(order.getId(), items);
    var reservation = catalog.reserve(order, items);
    if (!reservation.reserved()) return outOfStock(order, requestedLines);
    var quotes = OrderInventory.bySku(reservation.items());
    snapshots.verify(owner, request.snapshotToken(), qtyBySku, quotes);

    var lines = new ArrayList<OrderLineResponse>();
    var voucherLines = new ArrayList<VoucherCalculator.LineItem>();
    long subtotal = 0;
    for (var line : checkout.items()) {
      var quote = quotes.get(line.sku());
      subtotal += (long) quote.effectivePrice() * line.qty();
      lines.add(mapper.toLine(quote, line.qty()));
      voucherLines.add(new VoucherCalculator.LineItem(quote.genre(), quote.effectivePrice(), line.qty()));
    }

    long finalTotal = subtotal;
    if (voucherCode != null) {
      VoucherService.AppliedVoucher applied = voucherService.validateAndCalculate(owner, voucherCode, voucherLines);
      voucherService.consumeForOrder(applied.voucher(), order.getId(), owner, applied.discount());
      order.applyVoucher(applied.voucher().getId(), applied.voucher().getCode(), applied.discount());
      finalTotal = applied.finalTotal();
    }

    order.setInventoryReserved(true);
    order.setInventoryDeducted(false);

    Instant now = Instant.now();
    String orderCode = OrderCodeGenerator.generate(now);
    for (int attempt = 0; attempt < 10 && orders.count("orderCode", orderCode) > 0; attempt++) {
      orderCode = OrderCodeGenerator.generate(now);
    }
    order.setOrderCode(orderCode);
    OrderStatus initialStatus = awaitPayment ? OrderStatus.PENDING : OrderStatus.CONFIRMED;
    if (awaitPayment) {
      order.setPaymentDeadline(now.plus(config.payment().deadlineMinutes(), ChronoUnit.MINUTES));
    }

    order.finish(initialStatus, finalTotal, writeLines(lines));
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), OrderStatus.PENDING, initialStatus, owner, "Khởi tạo đơn hàng", now));

    PaymentStatus initialPaymentStatus = "COD".equals(checkout.payment())
        ? PaymentStatus.UNPAID
        : (awaitPayment ? PaymentStatus.PENDING : PaymentStatus.PAID);
    PaymentEntity paymentEntity = new PaymentEntity(
        order.getId(), checkout.payment(), initialPaymentStatus, finalTotal, now);
    payments.persist(paymentEntity);
    if (initialPaymentStatus == PaymentStatus.PAID) catalog.event("paid", order, lines, owner, null);

    snapshots.consume(owner, request.snapshotToken());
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
      return addresses.validate(new AddressValidateRequest(details.provinceCode(), details.wardCode(),
          details.locality(), details.detail())).formattedAddress();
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

    if (wasDeducted || wasReserved) catalog.release(order, lines, actor, "Order cancelled");
    catalog.event("cancelled", order, lines, actor, "Order cancelled");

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
    var lines = readLines(order);
    if (!order.isInventoryReserved() && !catalog.reserve(order, OrderInventory.lines(lines)).reserved()) {
      throw new BusinessException(409, "Không đủ tồn kho để xuất đơn hàng.");
    }
    catalog.commit(order, lines);
    order.setInventoryReserved(false);
    order.setInventoryDeducted(true);
  }

  // The monolith hashed a two-entry Map.of. Its iteration order can vary between JVMs.
  private boolean matchesLegacyHash(String stored, Checkout checkout, String voucherCode) {
    var fields = new LinkedHashMap<String,Object>();
    fields.put("checkout", checkout);
    fields.put("voucherCode", voucherCode);
    if (stored.equals(requestHash(fields))) return true;
    fields.remove("checkout");
    fields.put("checkout", checkout);
    return stored.equals(requestHash(fields));
  }

  private String requestHash(Map<String,Object> fields) {
    try {
      byte[] content = json.writeValueAsBytes(fields);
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
