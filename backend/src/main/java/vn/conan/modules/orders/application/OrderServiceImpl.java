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
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.OrderResponse;
import vn.conan.modules.orders.domain.Checkout;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.PurchaseEntity;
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
  private final MeterRegistry metrics;

  @Inject
  public OrderServiceImpl(
      OrderRepository orders, CatalogRepository books, SkuRepository inventory,
      OrderMapper mapper, ObjectMapper json, AddressService addresses,
      CatalogService catalog, MeterRegistry metrics) {
    this.orders = orders;
    this.books = books;
    this.inventory = inventory;
    this.mapper = mapper;
    this.json = json;
    this.addresses = addresses;
    this.catalog = catalog;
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
    Checkout checkout;
    try {
      String address = resolveAddress(request);
      checkout = mapper.toCommand(request, address).validated();
    } catch (IllegalArgumentException e) {
      throw new BusinessException(400, e.getMessage());
    }

    String id = UUID.randomUUID().toString();
    String hash = requestHash(checkout);
    String requestedLines = writeLines(checkout.items());
    orders.insertIfAbsent(id, owner, key, hash, checkout, requestedLines);
    var order = orders.findRequest(owner, key);
    if (!hash.equals(order.getRequestHash())) {
      throw new BusinessException(409, "Mã yêu cầu đã dùng cho giỏ hàng khác");
    }
    if (!id.equals(order.getId())) return view(order);

    // All inventory mutations lock books before SKUs, independently of SKU numbering.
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
    long total = 0;
    for (var sku : lockedSkus) {
      int qty = qtyBySku.get(sku.getId());
      PriceQuote quote = quotes.get(sku.getId());
      total += (long) quote.effectivePrice() * qty;
      lines.add(new LockedLine(sku, mapper.toLine(sku, qty, quote)));
    }

    catalog.claimPromotionsForOrder(order.getId(), owner, quotes, qtyBySku);

    for (var line : lines) line.sku().sell(line.response().qty());
    var snapshot = lines.stream().map(LockedLine::response).toList();
    order.finish(OrderStatus.CONFIRMED, total, writeLines(snapshot));
    catalog.evictCache();
    metrics.counter("conan_orders_total", "status", OrderStatus.CONFIRMED.name()).increment();
    LOG.infof("Order %s finished with status=%s payment=%s total=%d",
        order.getId(), OrderStatus.CONFIRMED, checkout.payment(), total);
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
  public void progress(String id, String next) {
    if (next == null) throw new BusinessException(400, "Thiếu trạng thái đơn hàng");
    boolean updated = switch (next) {
      case "SHIPPED" -> orders.progress(id, OrderStatus.CONFIRMED, OrderStatus.SHIPPED);
      case "DELIVERED" -> orders.progress(id, OrderStatus.SHIPPED, OrderStatus.DELIVERED);
      default -> false;
    };
    if (!updated) throw new BusinessException(409, "Trạng thái đơn không hợp lệ");
    LOG.infof("Order %s progressed to %s", id, next);
  }

  private String requestHash(Checkout checkout) {
    try {
      byte[] content = json.writeValueAsBytes(checkout);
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

  private OrderResponse view(PurchaseEntity order) {
    try {
      return mapper.toResponse(order, json.readValue(order.getLinesJson(), ORDER_LINES));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot read order lines", e);
    }
  }
}
