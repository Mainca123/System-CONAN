package vn.conan.modules.catalog.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.util.*;
import vn.conan.common.internal.*;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.domain.*;
import vn.conan.modules.catalog.infrastructure.*;

@ApplicationScoped
@Transactional
public class ReservationService {
  @Inject CatalogRepository books;
  @Inject SkuRepository skus;
  @Inject CatalogService catalog;
  @Inject EntityManager db;
  @Inject ObjectMapper json;
  @Inject PromotionUsageRepository usages;

  static SortedMap<Integer,Integer> quantities(List<StockItem> items) {
    var result = new TreeMap<Integer,Integer>();
    if (items == null || items.isEmpty() || items.size() > 60) throw invalid();
    for (var item : items) {
      if (item == null || item.skuId() < 1 || item.qty() < 1 || item.qty() > 99
          || result.put(item.skuId(), item.qty()) != null) throw invalid();
    }
    return result;
  }

  public InternalCatalogQuoteResponse quote(List<StockItem> items) {
    var requested = quantities(items);
    var rows = skus.list("book.active = true and id in ?1 order by id", requested.keySet());
    if (rows.size() != requested.size()) throw new BusinessException(404, "Không tìm thấy phiên bản sách.");
    return new InternalCatalogQuoteResponse(describe(rows, catalog.quoteSkus(rows)));
  }

  public InternalReserveResponse reserve(InternalReserveRequest request) {
    if (request == null || request.userId() == null || request.userId().isBlank()
        || request.userId().length() > 255) throw invalid();
    var qty = quantities(request.items());
    var receipt = lockOrder(request.orderId(), qty);
    if (receipt.owner != null && !receipt.owner.equals(request.userId())) throw conflict();
    if ("RESERVED".equals(receipt.state) || "COMMITTED".equals(receipt.state)) {
      try {
        return json.readValue(receipt.quoteJson, InternalReserveResponse.class);
      } catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }
    if (!Set.of("NEW", "REVIEW").contains(receipt.state)) throw conflict();

    var ids = List.copyOf(qty.keySet());
    for (int bookId : skus.bookIdsForSkus(ids)) {
      if (books.lockActive(bookId).isEmpty()) return unavailable();
    }
    List<SkuEntity> rows = new ArrayList<>();
    for (int id : ids) {
      var sku = skus.lockStock(id).orElse(null);
      if (sku == null || sku.getAvailable() < qty.get(id)) return unavailable();
      rows.add(sku);
    }
    var prices = catalog.quoteSkus(rows);
    catalog.claimPromotionsForOrder(request.orderId(), request.userId(), prices, qty);
    for (var sku : rows) {
      sku.reserve(qty.get(sku.getId()));
      log(sku, receipt.orderId, StockLogType.RESERVE, 0, request.userId(), "Giữ tồn kho cho đơn hàng");
    }
    var response = new InternalReserveResponse(true, null, describe(rows, prices));
    receipt.state = "RESERVED";
    receipt.owner = request.userId();
    receipt.quoteJson = encode(response);
    catalog.stockChanged(rows.stream().map(s -> s.getBook().getId()).distinct().toList());
    return response;
  }

  public enum Action { COMMIT, RELEASE, RESTOCK }

  public void mutate(Action action, InternalStockMutationRequest request) {
    if (request == null) throw invalid();
    var qty = quantities(request.items());
    var receipt = lockOrder(request.orderId(), qty);
    String state = receipt.state;
    if ("NEW".equals(state)) state = legacyState(receipt.orderId, qty.keySet());
    if (action == Action.COMMIT && "COMMITTED".equals(state)) return;
    if (action != Action.COMMIT && Set.of("RELEASED", "RESTOCKED").contains(state)) return;
    if (action == Action.RELEASE && Set.of("NEW", "REVIEW").contains(state)) {
      receipt.state = "RECONCILIATION_HOLD".equals(request.reason()) ? "REVIEW" : "RELEASED";
      return;
    }
    boolean physical = "COMMITTED".equals(state);
    boolean allowed = switch (action) {
      case RESTOCK -> physical;
      case COMMIT -> "RESERVED".equals(state);
      case RELEASE -> physical || "RESERVED".equals(state);
    };
    if (!allowed) throw conflict();

    for (int id : qty.keySet()) {
      var sku = skus.lockStock(id).orElseThrow(ReservationService::conflict);
      int count = qty.get(id);
      if (!physical && sku.getHeld() < count) throw conflict();
      if (action == Action.COMMIT) {
        sku.confirmReserved(count, true);
        log(sku, receipt.orderId, StockLogType.EXPORT_ORDER, -count, request.actor(), "Xuất kho giao đơn hàng");
      } else {
        if (physical) sku.restoreDeducted(count);
        else sku.releaseReserved(count);
        log(sku, receipt.orderId, StockLogType.CANCEL_RESTORE, physical ? count : 0, request.actor(), request.reason());
      }
    }
    if (action == Action.RELEASE && "CHECKOUT_ROLLBACK".equals(request.reason())) {
      undoPromotionClaims(receipt.orderId);
    }
    receipt.state = switch (action) {
      case COMMIT -> "COMMITTED";
      case RELEASE -> "RECONCILIATION_HOLD".equals(request.reason()) ? "REVIEW" : "RELEASED";
      case RESTOCK -> "RESTOCKED";
    };
    catalog.stockChanged(skus.bookIdsForSkus(List.copyOf(qty.keySet())));
  }

  private void undoPromotionClaims(String orderId) {
    for (var usage : usages.list("orderId = ?1 order by campaignId", orderId)) {
      db.createQuery("update PromotionCampaignEntity c set c.usedCount = c.usedCount - 1, c.version = c.version + 1 where c.id = :id and c.usedCount > 0")
          .setParameter("id", usage.getCampaignId()).executeUpdate();
      usages.delete(usage);
    }
  }

  private Reservation lockOrder(String id, Map<Integer,Integer> qty) {
    if (id == null || id.isBlank() || id.length() > 36) throw invalid();
    db.createNativeQuery("INSERT INTO catalog_reservations(order_id) VALUES (?1) ON DUPLICATE KEY UPDATE order_id=order_id")
        .setParameter(1, id).executeUpdate();
    var receipt = (Reservation) db.createNativeQuery(
        "SELECT * FROM catalog_reservations WHERE order_id=?1 FOR UPDATE", Reservation.class)
        .setParameter(1, id).getSingleResult();
    String items = encode(qty);
    if (receipt.itemsJson != null && !receipt.itemsJson.equals(items)) throw conflict();
    receipt.itemsJson = items;
    return receipt;
  }

  // Existing monolith orders have stock logs but no reservation receipt.
  private String legacyState(String id, Set<Integer> ids) {
    String state = null;
    for (int skuId : ids) {
      var logs = db.createQuery("select l.type from StockLogEntity l where l.orderId = :id and l.skuId = :sku order by l.id desc", StockLogType.class)
          .setParameter("id", id).setParameter("sku", skuId).setMaxResults(1).getResultList();
      String line = logs.isEmpty() ? "NEW" : switch (logs.get(0)) {
        case EXPORT_ORDER, CONFIRM_RESERVE -> "COMMITTED";
        case RESERVE -> "RESERVED";
        default -> "RELEASED";
      };
      if (state != null && !state.equals(line)) throw conflict();
      state = line;
    }
    return state;
  }

  private List<InternalSkuQuote> describe(List<SkuEntity> rows, Map<Integer,PriceQuote> prices) {
    return rows.stream().map(s -> {
      var p = prices.get(s.getId());
      var book = s.getBook();
      return new InternalSkuQuote(s.getId(), book.getId(), book.getTitle(), book.getGenre(), s.getEdition(),
          p.listPrice(), p.effectivePrice(), p.savings(), p.promotion() == null ? null : p.promotion().campaignId(),
          p.promotion() == null ? null : p.promotion().name(), s.getAvailable(), s.getHeld(), s.getOnHand(),
          s.getVolume(), p.regularPrice());
    }).toList();
  }

  private void log(SkuEntity sku, String order, StockLogType type, int delta, String actor, String reason) {
    catalog.recordStockLog(sku.getBook().getId(), sku.getId(), order, type, delta, sku.getOnHand(), actor,
        reason == null ? "" : reason);
  }

  private String encode(Object value) {
    try { return json.writeValueAsString(value); }
    catch (JsonProcessingException e) { throw new IllegalStateException(e); }
  }

  private static InternalReserveResponse unavailable() { return new InternalReserveResponse(false, "OUT_OF_STOCK", List.of()); }
  private static BusinessException invalid() { return new BusinessException(400, "Invalid stock request"); }
  private static BusinessException conflict() { return new BusinessException(409, "Reservation does not match this stock operation"); }
}
