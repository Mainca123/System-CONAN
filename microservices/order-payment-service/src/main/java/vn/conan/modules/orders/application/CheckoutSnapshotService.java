package vn.conan.modules.orders.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.enterprise.event.Event;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.event.TransactionPhase;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import vn.conan.common.internal.InternalSkuQuote;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.SnapshotResponse;

@ApplicationScoped
public class CheckoutSnapshotService {
  private final OrderInventory catalog;
  private final Cache<String, Map<Integer, SnapshotResponse.LinePrice>> snapshots = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(30))
      .maximumSize(4096)
      .build();

  @Inject
  public CheckoutSnapshotService(OrderInventory catalog) {
    this.catalog = catalog;
  }

  @Transactional
  public SnapshotResponse create(String owner, List<CheckoutRequest.Line> items) {
    if (items == null || items.isEmpty()) {
      throw new BusinessException(400, "Giỏ hàng trống.");
    }
    var qtyBySku = OrderInventory.quantities(items);
    var quotes = catalog.quote(qtyBySku);
    List<SnapshotResponse.LinePrice> lines = new ArrayList<>(qtyBySku.size());
    Map<Integer, SnapshotResponse.LinePrice> bySku = new LinkedHashMap<>();
    long subtotal = 0;
    for (var entry : qtyBySku.entrySet()) {
      int skuId = entry.getKey();
      int qty = entry.getValue();
      int effectivePrice = quotes.get(skuId).effectivePrice();
      subtotal += (long) effectivePrice * qty;
      var line = new SnapshotResponse.LinePrice(skuId, qty, effectivePrice);
      lines.add(line);
      bySku.put(skuId, line);
    }
    String token = UUID.randomUUID().toString();
    snapshots.put(key(owner, token), Map.copyOf(bySku));
    return new SnapshotResponse(token, List.copyOf(lines), subtotal);
  }

  public void verify(String owner, String token, Map<Integer, Integer> qtyBySku, Map<Integer, InternalSkuQuote> quotes) {
    if (token == null || token.isBlank()) return;
    Map<Integer, SnapshotResponse.LinePrice> expected = snapshots.getIfPresent(key(owner, token));
    if (expected == null || expected.size() != qtyBySku.size()) {
      throw new BusinessException(409, "CHECKOUT_SNAPSHOT_MISMATCH: Phiên đặt hàng đã hết hạn hoặc giỏ hàng thay đổi.");
    }
    for (var entry : qtyBySku.entrySet()) {
      SnapshotResponse.LinePrice snap = expected.get(entry.getKey());
      InternalSkuQuote quote = quotes.get(entry.getKey());
      if (snap == null || quote == null
          || snap.qty() != entry.getValue()
          || snap.effectivePrice() != quote.effectivePrice()) {
        throw new BusinessException(409, "CHECKOUT_SNAPSHOT_MISMATCH: Giá sản phẩm vừa thay đổi, vui lòng tải lại giỏ hàng.");
      }
    }
  }

  record UsedSnapshot(String key) {}

  @Inject Event<UsedSnapshot> used;

  public void consume(String owner, String token) {
    if (token != null && !token.isBlank()) {
      used.fire(new UsedSnapshot(key(owner, token)));
    }
  }

  void committed(@Observes(during = TransactionPhase.AFTER_SUCCESS)
      UsedSnapshot snapshot) {
    snapshots.invalidate(snapshot.key());
  }

  private static String key(String owner, String token) {
    return owner + ":" + token.strip();
  }
}
