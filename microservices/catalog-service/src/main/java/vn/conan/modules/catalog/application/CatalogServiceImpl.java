package vn.conan.modules.catalog.application;

import static vn.conan.common.domain.Validation.required;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.api.BookDetailResponse;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.catalog.api.BookSummaryResponse;
import vn.conan.modules.catalog.api.StockAdjustmentRequest;
import vn.conan.modules.catalog.api.StockLogResponse;
import vn.conan.modules.catalog.api.StockResponse;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.api.VariantResponse;
import vn.conan.modules.catalog.domain.BookEntity;
import vn.conan.modules.catalog.domain.PriceQuote;
import vn.conan.modules.catalog.domain.PricingPolicy;
import vn.conan.modules.catalog.domain.PromotionUsageEntity;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.domain.StockLogEntity;
import vn.conan.modules.catalog.domain.StockLogType;
import vn.conan.modules.catalog.infrastructure.CatalogMapper;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.PromotionCampaignRepository;
import vn.conan.modules.catalog.infrastructure.PromotionMapper;
import vn.conan.modules.catalog.infrastructure.PromotionUsageRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.catalog.infrastructure.StockLogRepository;

@ApplicationScoped
public class CatalogServiceImpl implements CatalogService {
  @Inject CatalogEvents events;

  private static final String ALL_BOOKS_KEY = "all";
  private static final Pattern IMAGE_DATA_URL =
      Pattern.compile("^data:image/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$");

  private final ObjectReader previewReader;
  private final CatalogRepository books;
  private final SkuRepository inventory;
  private final StockLogRepository stockLogs;
  private final PromotionCampaignRepository campaigns;
  private final PromotionUsageRepository promotionUsages;
  private final CatalogMapper mapper;
  private final PromotionMapper promotionMapper;
  private final Cache<String, List<BookSummaryResponse>> summaryCache = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(2))
      .maximumSize(4)
      .build();
  private final Cache<Integer, BookDetailResponse> detailCache = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(2))
      .maximumSize(256)
      .build();

  @Inject
  public CatalogServiceImpl(
      CatalogRepository books,
      SkuRepository inventory,
      StockLogRepository stockLogs,
      PromotionCampaignRepository campaigns,
      PromotionUsageRepository promotionUsages,
      CatalogMapper mapper,
      PromotionMapper promotionMapper,
      ObjectMapper json) {
    this.previewReader = json.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    this.books = books;
    this.inventory = inventory;
    this.stockLogs = stockLogs;
    this.campaigns = campaigns;
    this.promotionUsages = promotionUsages;
    this.mapper = mapper;
    this.promotionMapper = promotionMapper;
  }

  @Override
  @Transactional
  public List<BookSummaryResponse> list() {
    List<BookSummaryResponse> cached = summaryCache.getIfPresent(ALL_BOOKS_KEY);
    if (cached != null) return cached;

    Instant now = Instant.now();
    List<BookEntity> activeBooks = books.list("active", Sort.by("id"), true);
    List<PricingPolicy.CampaignSnapshot> running = runningCampaigns(now);
    Map<Integer, List<SkuEntity>> skusByBook = new HashMap<>();
    for (SkuEntity sku : inventory.listActiveBookVariants()) {
      skusByBook.computeIfAbsent(sku.getBook().getId(), ignored -> new ArrayList<>()).add(sku);
    }

    List<BookSummaryResponse> fresh = new ArrayList<>(activeBooks.size());
    for (BookEntity book : activeBooks) {
      List<SkuEntity> variants = skusByBook.getOrDefault(book.getId(), List.of());
      long available = variants.stream().mapToLong(SkuEntity::getAvailable).sum();
      PricingPolicy.BookScope scope = scopeOf(book);
      PriceQuote lowestQuote = null;
      SkuEntity lowestSku = null;
      for (SkuEntity sku : variants) {
        PriceQuote quote = PricingPolicy.quote(
            sku.getId(), sku.getPrice(), sku.getSalePercent(), scope, running, now);
        if (lowestQuote == null
            || Comparator.comparingInt(PriceQuote::effectivePrice).compare(quote, lowestQuote) < 0) {
          lowestQuote = quote;
          lowestSku = sku;
        }
      }
      Integer price = lowestQuote == null ? null : lowestQuote.effectivePrice();
      Integer listPrice = lowestQuote != null && lowestQuote.effectivePrice() < lowestQuote.listPrice()
          ? lowestQuote.listPrice()
          : null;
      Integer salePercent = null;
      if (lowestQuote != null && lowestQuote.savingsPercent() > 0) {
        salePercent = lowestQuote.savingsPercent();
      } else if (lowestSku != null && lowestSku.getSalePercent() > 0) {
        salePercent = lowestSku.getSalePercent();
      }
      String promoName = lowestQuote != null && lowestQuote.promotion() != null
          ? lowestQuote.promotion().name()
          : null;
      fresh.add(mapper.toSummary(book, price, available, listPrice, salePercent, promoName));
    }

    summaryCache.put(ALL_BOOKS_KEY, List.copyOf(fresh));
    return fresh;
  }

  @Override
  @Transactional
  public BookDetailResponse detail(int id) {
    BookDetailResponse cached = detailCache.getIfPresent(id);
    if (cached != null) return cached;
    BookDetailResponse fresh = detailOf(books.findActive(id).orElseThrow(CatalogServiceImpl::notFound));
    detailCache.put(id, fresh);
    return fresh;
  }

  @Override
  @Transactional
  public BookDetailResponse create(BookRequest request) {
    BookEntity book = mapper.toEntity(validate(request));
    books.persist(book);
    evictCache();
    return publish(book);
  }

  @Override
  @Transactional
  public BookDetailResponse edit(int id, BookRequest request) {
    BookRequest validated = validate(request);
    BookEntity book = books.lockActive(id).orElseThrow(CatalogServiceImpl::notFound);
    mapper.update(validated, book);
    evictCache();
    return publish(book);
  }

  @Override
  @Transactional
  public void archive(int id) {
    books.lockActive(id).orElseThrow(CatalogServiceImpl::notFound).archive();
    events.enqueue("catalog.book.deleted", new vn.conan.common.internal.BookDeleted(id));
    evictCache();
  }

  @Override
  @Transactional
  public BookDetailResponse addVariant(int id, VariantRequest request) {
    int salePercent = request == null || request.salePercent() == null ? 0 : request.salePercent();
    if (request == null || request.volume() < 1 || request.quantity() < 0
        || request.price() < 1 || request.price() > 100000000
        || salePercent < 0 || salePercent > PricingPolicy.MAX_DISCOUNT_PERCENT) {
      throw new BusinessException(400, "Tập, giá hoặc số lượng không hợp lệ");
    }
    String edition = required(request.edition(), 80);
    BookEntity book = books.lockActive(id).orElseThrow(CatalogServiceImpl::notFound);
    if (inventory.exists(id, request.volume(), edition)) {
      throw new BusinessException(409, "Phiên bản đã tồn tại");
    }
    var variant = new VariantRequest(request.volume(), edition, request.price(), request.quantity(), salePercent);
    inventory.persist(mapper.toEntity(book, variant));
    evictCache();
    return publish(book);
  }

  @Override
  @Transactional
  public StockResponse adjustStock(int id, StockAdjustmentRequest request) {
    if (request == null) throw new BusinessException(400, "Vui lòng nhập thông tin điều chỉnh kho");
    Integer price = request.price();
    if (price != null && (price < 1 || price > 100000000)) {
      throw new BusinessException(400, "Giá không hợp lệ");
    }
    Integer salePercent = request.salePercent();
    if (salePercent != null && (salePercent < 0 || salePercent > PricingPolicy.MAX_DISCOUNT_PERCENT)) {
      throw new BusinessException(400, "Phần trăm giảm phải từ 0 đến 90.");
    }
    int bookId = inventory.bookIdsForSkus(List.of(id)).stream().findFirst()
        .orElseThrow(CatalogServiceImpl::notFound);
    books.lockActive(bookId).orElseThrow(CatalogServiceImpl::notFound);
    var sku = inventory.lockStock(id).orElseThrow(CatalogServiceImpl::notFound);
    if (request.originalStock() != null && !request.originalStock().equals(sku.getOnHand())) {
      throw new BusinessException(409, "Tồn kho vừa thay đổi bởi giao dịch khác, vui lòng tải lại.");
    }
    long quantity = (long) sku.getOnHand() + request.delta();
    if (quantity < sku.getHeld() || quantity > Integer.MAX_VALUE) {
      throw new BusinessException(409, "Điều chỉnh vượt số lượng khả dụng");
    }
    sku.setOnHand((int) quantity);
    if (price != null) sku.setPrice(price);
    if (salePercent != null) sku.setSalePercent(salePercent);
    if (request.delta() != 0) {
      recordStockLog(
          bookId,
          sku.getId(),
          null,
          request.delta() > 0 ? StockLogType.IMPORT : StockLogType.ADJUSTMENT,
          request.delta(),
          sku.getOnHand(),
          "admin",
          "Điều chỉnh tồn kho thủ công");
    }
    evictCache();
    publish(sku.getBook());
    return mapper.toStock(sku);
  }

  @Override
  @Transactional
  public List<StockLogResponse> stockLogs(int limit) {
    return stockLogs.recent(limit).stream().map(mapper::toStockLog).toList();
  }

  @Override
  public void recordStockLog(
      int bookId,
      int skuId,
      String orderId,
      StockLogType type,
      int quantity,
      int stockAfter,
      String performedBy,
      String note) {
    stockLogs.persist(new StockLogEntity(
        bookId, skuId, orderId, type, quantity, stockAfter,
        performedBy == null || performedBy.isBlank() ? "system" : performedBy,
        note, Instant.now()));
  }

  @Override
  public Map<Integer, PriceQuote> quoteSkus(List<SkuEntity> skus) {
    if (skus == null || skus.isEmpty()) return Map.of();
    Instant now = Instant.now();
    List<PricingPolicy.CampaignSnapshot> running = runningCampaigns(now);
    Map<Integer, PriceQuote> quotes = new LinkedHashMap<>(skus.size());
    for (SkuEntity sku : skus) {
      PriceQuote quote = PricingPolicy.quote(
          sku.getId(), sku.getPrice(), sku.getSalePercent(), scopeOf(sku.getBook()), running, now);
      quotes.put(sku.getId(), quote);
    }
    return quotes;
  }

  @Override
  @Transactional
  public void claimPromotionsForOrder(
      String orderId,
      String owner,
      Map<Integer, PriceQuote> quotes,
      Map<Integer, Integer> quantities) {
    if (quotes == null || quotes.isEmpty()) return;

    record ClaimSummary(int version, int units, long discountAmount) {}
    Map<Integer, ClaimSummary> byCampaign = new TreeMap<>();
    for (var entry : quotes.entrySet()) {
      PriceQuote quote = entry.getValue();
      if (quote.promotion() == null) continue;
      int qty = quantities.getOrDefault(entry.getKey(), 0);
      if (qty <= 0) continue;
      int campaignId = quote.promotion().campaignId();
      long lineDiscount = (long) quote.promotionDiscount() * qty;
      ClaimSummary prev = byCampaign.get(campaignId);
      if (prev == null) {
        byCampaign.put(campaignId, new ClaimSummary(quote.promotion().version(), qty, lineDiscount));
      } else {
        byCampaign.put(campaignId, new ClaimSummary(
            prev.version(), prev.units() + qty, prev.discountAmount() + lineDiscount));
      }
    }

    if (byCampaign.isEmpty()) return;
    Instant now = Instant.now();
    for (var entry : byCampaign.entrySet()) {
      int campaignId = entry.getKey();
      if (promotionUsages.existsForOrder(campaignId, orderId)) continue;
      ClaimSummary claim = entry.getValue();
      int updated = campaigns.claimUse(campaignId, claim.version(), now);
      if (updated == 0) {
        throw new BusinessException(409, "Chiến dịch khuyến mãi vừa thay đổi hoặc đã hết lượt sử dụng.");
      }
      promotionUsages.persist(new PromotionUsageEntity(
          campaignId, orderId, owner, claim.units(), claim.discountAmount(), now));
    }
    evictCache();
  }

  @Override
  public void evictCache() {
    summaryCache.invalidateAll();
    detailCache.invalidateAll();
  }

  private List<PricingPolicy.CampaignSnapshot> runningCampaigns(Instant now) {
    return campaigns.findRunningWithTargets(now).stream()
        .map(promotionMapper::toSnapshot)
        .toList();
  }

  @Override
  public void stockChanged(List<Integer> bookIds) {
    evictCache();
    if (events.isEnabled()) {
      for (int id : bookIds) books.findActive(id).ifPresent(this::publish);
    }
  }

  @Override
  public void promotionsChanged(PricingPolicy.CampaignSnapshot campaign) {
    evictCache();
    if (!events.isEnabled()) return;
    // Use the same BOOK / AUTHOR / GENRE matching rules as checkout, even after a pause.
    books.list("active", true).stream().filter(book -> campaign.covers(scopeOf(book))).forEach(this::publish);
  }

  private BookDetailResponse publish(BookEntity book) {
    var detail = detailOf(book);
    events.enqueue("catalog.book.upserted", vn.conan.modules.catalog.api.InternalCatalogResource.toBook(detail));
    return detail;
  }

  private BookDetailResponse detailOf(BookEntity book) {
    Instant now = Instant.now();
    List<PricingPolicy.CampaignSnapshot> running = runningCampaigns(now);
    PricingPolicy.BookScope scope = scopeOf(book);
    List<VariantResponse> variants = inventory.variants(book.getId()).stream()
        .map(sku -> {
          PriceQuote quote = PricingPolicy.quote(
              sku.getId(), sku.getPrice(), sku.getSalePercent(), scope, running, now);
          return mapper.toVariant(sku, quote);
        })
        .toList();
    return mapper.toDetail(book, variants);
  }

  private static PricingPolicy.BookScope scopeOf(BookEntity book) {
    return new PricingPolicy.BookScope(book.getId(), book.getGenre(), book.getAuthor());
  }

  private BookRequest validate(BookRequest book) {
    if (book == null) throw new BusinessException(400, "Vui lòng nhập thông tin bộ truyện");
    return new BookRequest(
        required(book.title(), 150), required(book.author(), 100),
        required(book.genre(), 80), required(book.description(), 4000),
        validateCoverUrl(book.coverUrl()), validatePreviewJson(book.previewJson()));
  }

  private static boolean isValidImageUrl(String value) {
    if (IMAGE_DATA_URL.matcher(value).matches()) return true;
    try {
      URI uri = new URI(value);
      if (value.startsWith("/") && !value.startsWith("//")) return true;
      return uri.getHost() != null
          && ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()));
    } catch (URISyntaxException invalid) {
      return false;
    }
  }

  private static String validateCoverUrl(String value) {
    if (value == null || value.isBlank()) return null;
    String cover = value.strip();
    if (isValidImageUrl(cover)) return cover;
    throw new BusinessException(400, "Ảnh bìa không hợp lệ. Vui lòng dùng liên kết HTTPS hoặc ảnh PNG/JPG/WebP.");
  }

  private String validatePreviewJson(String value) {
    if (value == null || value.isBlank()) return null;
    String preview = value.strip();
    try {
      var tree = previewReader.readTree(preview);
      if (!tree.isObject()) {
        throw new BusinessException(400, "Nội dung xem trước phải là một đối tượng JSON hợp lệ.");
      }
      var pages = tree.get("pages");
      if (pages != null && pages.isArray()) {
        for (var page : pages) {
          if (page.isObject() && page.hasNonNull("imageUrl")) {
            String imageUrl = page.get("imageUrl").asText("").strip();
            if (!imageUrl.isEmpty() && !isValidImageUrl(imageUrl)) {
              throw new BusinessException(400, "Ảnh đọc thử không hợp lệ. Vui lòng dùng liên kết HTTPS hoặc ảnh PNG/JPG/WebP.");
            }
          }
        }
      }
      return preview;
    } catch (JsonProcessingException invalid) {
      throw new BusinessException(400, "Nội dung xem trước phải là một đối tượng JSON hợp lệ.");
    }
  }

  private static BusinessException notFound() {
    return new BusinessException(404, "Không tìm thấy dữ liệu");
  }
}
