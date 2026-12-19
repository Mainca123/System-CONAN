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
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jboss.logging.Logger;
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
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.VoucherCalculator;
import vn.conan.modules.orders.infrastructure.OrderMapper;
import vn.conan.modules.orders.infrastructure.OrderRepository;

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
  private final MeterRegistry metrics;

  @Inject
  public OrderServiceImpl(
      OrderRepository orders, CatalogRepository books, SkuRepository inventory,
      OrderMapper mapper, ObjectMapper json, AddressService addresses,
      CatalogService catalog, VoucherService voucherService, MeterRegistry metrics) {
    this.orders = orders;
    this.books = books;
    this.inventory = inventory;
    this.mapper = mapper;
    this.json = json;
    this.addresses = addresses;
    this.catalog = catalog;
    this.voucherService = voucherService;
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

    var snapshot = lines.stream().map(LockedLine::response).toList();
    order.finish(OrderStatus.CONFIRMED, finalTotal, writeLines(snapshot));
    catalog.evictCache();
    metrics.counter("conan_orders_total", "status", OrderStatus.CONFIRMED.name()).increment();
    LOG.infof("Order %s finished with status=%s payment=%s total=%d",
        order.getId(), OrderStatus.CONFIRMED, checkout.payment(), finalTotal);
    return mapper.toResponse(order, snapshot);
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
    // Older clients and saved profiles can send both shapes; partial structured data
    // must not erase a usable legacy address.
    return request.address();
  }

  private static boolean hasText(String value) {
    return value != null && !value.isBlank();
  }

  @Override
  public List<OrderResponse> history(String owner) {
    return orders.forOwner(owner).stream().map(this::view).toList();
  }

  @Override
  public List<OrderResponse> adminList() {
    return orders.all().stream().map(this::view).toList();
  }

  @Override
  public OrderResponse get(String owner, String id) {
    return orders.findOwned(owner, id).map(this::view)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy dữ liệu"));
  }

  @Override
  @Transactional
  public OrderResponse confirmReceived(String owner, String id) {
    var order = orders.findOwned(owner, id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng"));
    if (order.getStatus() == OrderStatus.COMPLETED) {
      return view(order);
    }
    if (!orders.confirmReceived(owner, id)) {
      throw new BusinessException(409, "Chỉ có thể xác nhận đã nhận hàng sau khi đơn đã được giao.");
    }
    LOG.infof("Order %s confirmed received by owner %s", id, owner);
    return view(orders.findOwned(owner, id).orElse(order));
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
    if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.CONFIRMED) {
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

    order.markCancelled();
    voucherService.refundIfApplied(order);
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

    if ("SHIPPED".equals(next)) {
      if (order.getStatus() != OrderStatus.CONFIRMED) {
        throw new BusinessException(409, "Trạng thái đơn không hợp lệ");
      }
      if (!order.isInventoryDeducted()) {
        deductInventoryForShipment(order);
      }
      order.finish(OrderStatus.SHIPPED, order.getTotal(), order.getLinesJson());
      catalog.evictCache();
      LOG.infof("Order %s progressed to SHIPPED", id);
      return;
    }

    if ("DELIVERED".equals(next)) {
      if (order.getStatus() != OrderStatus.SHIPPED) {
        throw new BusinessException(409, "Trạng thái đơn không hợp lệ");
      }
      order.finish(OrderStatus.DELIVERED, order.getTotal(), order.getLinesJson());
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
    return mapper.toResponse(order, readLines(order));
  }
}
