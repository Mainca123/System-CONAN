package vn.conan.modules.orders.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.PriceQuote;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.SnapshotResponse;

@ApplicationScoped
public class CheckoutSnapshotService {
  private final SkuRepository skus;
  private final CatalogService catalog;
  private final Cache<String, Map<Integer, SnapshotResponse.LinePrice>> snapshots = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(30))
      .maximumSize(4096)
      .build();

  @Inject
  public CheckoutSnapshotService(SkuRepository skus, CatalogService catalog) {
    this.skus = skus;
    this.catalog = catalog;
  }

  @Transactional
  public SnapshotResponse create(String owner, List<CheckoutRequest.Line> items) {
    if (items == null || items.isEmpty()) {
      throw new BusinessException(400, "Giỏ hàng trống.");
    }
    List<SkuEntity> loaded = new ArrayList<>();
    Map<Integer, Integer> qtyBySku = new LinkedHashMap<>();
    for (CheckoutRequest.Line line : items) {
      if (line == null || line.sku() < 1 || line.qty() < 1) {
        throw new BusinessException(400, "Dữ liệu giỏ hàng không hợp lệ.");
      }
      SkuEntity sku = skus.findByIdOptional(line.sku())
          .orElseThrow(() -> new BusinessException(404, "Không tìm thấy phiên bản sách #" + line.sku()));
      loaded.add(sku);
      qtyBySku.merge(sku.getId(), line.qty(), Integer::sum);
    }
    Map<Integer, PriceQuote> quotes = catalog.quoteSkus(loaded);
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

  public void verify(String owner, String token, Map<Integer, Integer> qtyBySku, Map<Integer, PriceQuote> quotes) {
    if (token == null || token.isBlank()) return;
    Map<Integer, SnapshotResponse.LinePrice> expected = snapshots.getIfPresent(key(owner, token));
    if (expected == null || expected.size() != qtyBySku.size()) {
      throw new BusinessException(409, "CHECKOUT_SNAPSHOT_MISMATCH: Phiên đặt hàng đã hết hạn hoặc giỏ hàng thay đổi.");
    }
    for (var entry : qtyBySku.entrySet()) {
      SnapshotResponse.LinePrice snap = expected.get(entry.getKey());
      PriceQuote quote = quotes.get(entry.getKey());
      if (snap == null || quote == null
          || snap.qty() != entry.getValue()
          || snap.effectivePrice() != quote.effectivePrice()) {
        throw new BusinessException(409, "CHECKOUT_SNAPSHOT_MISMATCH: Giá sản phẩm vừa thay đổi, vui lòng tải lại giỏ hàng.");
      }
    }
  }

  public void consume(String owner, String token) {
    if (token != null && !token.isBlank()) {
      snapshots.invalidate(key(owner, token));
    }
  }

  private static String key(String owner, String token) {
    return owner + ":" + token.strip();
  }
}
