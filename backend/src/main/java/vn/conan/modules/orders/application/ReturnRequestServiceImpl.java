package vn.conan.modules.orders.application;

import static vn.conan.common.domain.Validation.required;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import vn.conan.common.config.AppConfig;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.domain.StockLogType;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.ReturnDecisionRequest;
import vn.conan.modules.orders.api.ReturnRequestDto;
import vn.conan.modules.orders.api.ReturnResponse;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.OrderStatusHistoryEntity;
import vn.conan.modules.orders.domain.PaymentStatus;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.ReturnRequestEntity;
import vn.conan.modules.orders.domain.ReturnStatus;
import vn.conan.modules.orders.infrastructure.OrderMapper;
import vn.conan.modules.orders.infrastructure.OrderRepository;
import vn.conan.modules.orders.infrastructure.OrderStatusHistoryRepository;
import vn.conan.modules.orders.infrastructure.PaymentRepository;
import vn.conan.modules.orders.infrastructure.ReturnRequestRepository;

@ApplicationScoped
public class ReturnRequestServiceImpl implements ReturnRequestService {
  private static final TypeReference<List<OrderLineResponse>> ORDER_LINES = new TypeReference<>() {};

  private final ReturnRequestRepository returns;
  private final OrderRepository orders;
  private final OrderStatusHistoryRepository histories;
  private final PaymentRepository payments;
  private final CatalogRepository books;
  private final SkuRepository inventory;
  private final CatalogService catalog;
  private final OrderMapper mapper;
  private final ObjectMapper json;
  private final AppConfig config;

  @Inject
  public ReturnRequestServiceImpl(
      ReturnRequestRepository returns,
      OrderRepository orders,
      OrderStatusHistoryRepository histories,
      PaymentRepository payments,
      CatalogRepository books,
      SkuRepository inventory,
      CatalogService catalog,
      OrderMapper mapper,
      ObjectMapper json,
      AppConfig config) {
    this.returns = returns;
    this.orders = orders;
    this.histories = histories;
    this.payments = payments;
    this.books = books;
    this.inventory = inventory;
    this.catalog = catalog;
    this.mapper = mapper;
    this.json = json;
    this.config = config;
  }

  @Override
  @Transactional
  public ReturnResponse create(String owner, ReturnRequestDto request) {
    if (request == null) {
      throw new BusinessException(400, "Vui lòng nhập thông tin yêu cầu hoàn trả.");
    }
    String orderId = required(request.orderId(), 36);
    String reason = required(request.reason(), 1000);
    PurchaseEntity order = orders.lockById(orderId)
        .filter(o -> o.getOwner().equals(owner))
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng."));

    if (order.getStatus() != OrderStatus.DELIVERED && order.getStatus() != OrderStatus.COMPLETED) {
      throw new BusinessException(409, "Chỉ có thể yêu cầu hoàn trả khi đơn hàng đã giao hoặc đã nhận.");
    }
    if (returns.findByOrderId(orderId).isPresent()) {
      throw new BusinessException(409, "Đơn hàng này đã có yêu cầu hoàn trả.");
    }
    Instant now = Instant.now();
    Instant baseTime = order.getDeliveredAt() != null ? order.getDeliveredAt() : order.getCreated();
    int windowDays = config.payment().returnWindowDays();
    if (baseTime != null && now.isAfter(baseTime.plus(windowDays, ChronoUnit.DAYS))) {
      throw new BusinessException(409, "Đã quá thời hạn " + windowDays + " ngày để yêu cầu hoàn trả.");
    }

    OrderStatus oldStatus = order.getStatus();
    if (!oldStatus.canTransitionTo(OrderStatus.RETURN_REQUESTED)) {
      throw new BusinessException(409, "Trạng thái đơn không hợp lệ để yêu cầu hoàn trả.");
    }

    order.setStatusBeforeReturn(oldStatus);
    order.finish(OrderStatus.RETURN_REQUESTED, order.getTotal(), order.getLinesJson());
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), oldStatus, OrderStatus.RETURN_REQUESTED, owner, "Khách yêu cầu hoàn trả: " + reason, now));

    ReturnRequestEntity entity = new ReturnRequestEntity(order.getId(), owner, reason, order.getTotal(), now);
    returns.persist(entity);
    return mapper.toReturnResponse(entity);
  }

  @Override
  @Transactional
  public List<ReturnResponse> adminList() {
    return returns.listAllOrdered().stream().map(mapper::toReturnResponse).toList();
  }

  @Override
  @Transactional
  public ReturnResponse approve(int id, ReturnDecisionRequest request, String actor) {
    ReturnRequestEntity entity = returns.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy yêu cầu hoàn trả."));
    if (entity.getStatus() != ReturnStatus.PENDING) {
      throw new BusinessException(409, "Yêu cầu hoàn trả không ở trạng thái chờ duyệt.");
    }
    PurchaseEntity order = orders.lockById(entity.getOrderId())
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng."));
    if (!order.getStatus().canTransitionTo(OrderStatus.RETURNED)) {
      throw new BusinessException(409, "Không thể duyệt hoàn trả cho đơn ở trạng thái " + order.getStatus());
    }

    // Restore physical stock if previously deducted (idempotent via inventoryDeducted flag).
    if (order.isInventoryDeducted()) {
      restoreInventory(order, actor);
      order.setInventoryDeducted(false);
    }

    Instant now = Instant.now();
    OrderStatus oldStatus = order.getStatus();
    order.finish(OrderStatus.RETURNED, order.getTotal(), order.getLinesJson());
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), oldStatus, OrderStatus.RETURNED, actor, "Duyệt hoàn trả", now));

    payments.findByOrderId(order.getId()).ifPresent(p -> {
      if (p.getStatus() == PaymentStatus.PAID) {
        p.setStatus(PaymentStatus.REFUND_PENDING);
        p.setUpdatedAt(now);
      }
    });

    entity.setStatus(ReturnStatus.APPROVED);
    if (request != null && request.adminNote() != null) {
      entity.setAdminNote(request.adminNote().strip());
    }
    entity.setUpdatedAt(now);
    catalog.evictCache();
    return mapper.toReturnResponse(entity);
  }

  @Override
  @Transactional
  public ReturnResponse reject(int id, ReturnDecisionRequest request, String actor) {
    ReturnRequestEntity entity = returns.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy yêu cầu hoàn trả."));
    if (entity.getStatus() != ReturnStatus.PENDING) {
      throw new BusinessException(409, "Yêu cầu hoàn trả không ở trạng thái chờ duyệt.");
    }
    PurchaseEntity order = orders.lockById(entity.getOrderId())
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng."));

    OrderStatus revertTo = order.getStatusBeforeReturn() != null
        ? order.getStatusBeforeReturn()
        : OrderStatus.DELIVERED;
    if (!order.getStatus().canTransitionTo(revertTo)) {
      throw new BusinessException(409, "Không thể hoàn nguyên trạng thái đơn hàng.");
    }

    Instant now = Instant.now();
    OrderStatus oldStatus = order.getStatus();
    order.finish(revertTo, order.getTotal(), order.getLinesJson());
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), oldStatus, revertTo, actor, "Từ chối yêu cầu hoàn trả", now));

    entity.setStatus(ReturnStatus.REJECTED);
    if (request != null && request.adminNote() != null) {
      entity.setAdminNote(request.adminNote().strip());
    }
    entity.setUpdatedAt(now);
    return mapper.toReturnResponse(entity);
  }

  @Override
  @Transactional
  public ReturnResponse markRefunded(int id, ReturnDecisionRequest request, String actor) {
    ReturnRequestEntity entity = returns.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy yêu cầu hoàn trả."));
    if (entity.getStatus() == ReturnStatus.COMPLETED) {
      return mapper.toReturnResponse(entity);
    }
    if (entity.getStatus() != ReturnStatus.APPROVED) {
      throw new BusinessException(409, "Chỉ có thể hoàn tiền sau khi đã duyệt hoàn trả.");
    }
    PurchaseEntity order = orders.lockById(entity.getOrderId())
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy đơn hàng."));
    if (!order.getStatus().canTransitionTo(OrderStatus.REFUNDED)) {
      throw new BusinessException(409, "Không thể chuyển đơn sang đã hoàn tiền.");
    }

    Instant now = Instant.now();
    OrderStatus oldStatus = order.getStatus();
    order.finish(OrderStatus.REFUNDED, order.getTotal(), order.getLinesJson());
    histories.persist(new OrderStatusHistoryEntity(
        order.getId(), oldStatus, OrderStatus.REFUNDED, actor, "Hoàn tất hoàn tiền", now));

    payments.findByOrderId(order.getId()).ifPresent(p -> {
      p.setStatus(PaymentStatus.REFUNDED);
      p.setUpdatedAt(now);
    });

    entity.setStatus(ReturnStatus.COMPLETED);
    if (request != null && request.adminNote() != null && !request.adminNote().isBlank()) {
      entity.setAdminNote(request.adminNote().strip());
    }
    entity.setUpdatedAt(now);
    return mapper.toReturnResponse(entity);
  }

  private void restoreInventory(PurchaseEntity order, String actor) {
    List<OrderLineResponse> lines;
    try {
      lines = json.readValue(order.getLinesJson(), ORDER_LINES);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot read order lines", e);
    }
    List<Integer> skuIds = lines.stream().map(OrderLineResponse::sku).distinct().sorted().toList();
    if (skuIds.isEmpty()) return;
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
      sku.restoreDeducted(line.qty());
      catalog.recordStockLog(
          sku.getBook().getId(), sku.getId(), order.getId(),
          StockLogType.CANCEL_RESTORE, line.qty(), sku.getOnHand(),
          actor, "Hoàn tồn kho do duyệt hoàn trả");
    }
  }
}
