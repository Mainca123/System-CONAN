package vn.conan.modules.catalog.application;

import static vn.conan.common.domain.Validation.required;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.util.List;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.catalog.api.StockAdjustmentRequest;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.api.BookDetailResponse;
import vn.conan.modules.catalog.api.BookSummaryResponse;
import vn.conan.modules.catalog.api.StockResponse;
import vn.conan.modules.catalog.domain.BookEntity;
import vn.conan.modules.catalog.infrastructure.CatalogMapper;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.SkuRepository;

@ApplicationScoped
public class CatalogServiceImpl implements CatalogService {
  private static final String ALL_BOOKS_KEY = "all";

  private final CatalogRepository books;
  private final SkuRepository inventory;
  private final CatalogMapper mapper;
  private final Cache<String, List<BookSummaryResponse>> summaryCache = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(2))
      .maximumSize(4)
      .build();
  private final Cache<Integer, BookDetailResponse> detailCache = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofMinutes(2))
      .maximumSize(256)
      .build();

  @Inject
  public CatalogServiceImpl(CatalogRepository books, SkuRepository inventory, CatalogMapper mapper) {
    this.books = books;
    this.inventory = inventory;
    this.mapper = mapper;
  }

  @Override
  public List<BookSummaryResponse> list() {
    List<BookSummaryResponse> cached = summaryCache.getIfPresent(ALL_BOOKS_KEY);
    if (cached != null) return cached;
    List<BookSummaryResponse> fresh = books.listSummaries().stream()
        .map(row -> mapper.toSummary(row.book(), row.price(), row.available()))
        .toList();
    summaryCache.put(ALL_BOOKS_KEY, fresh);
    return fresh;
  }

  @Override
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
    return detailOf(book);
  }

  @Override
  @Transactional
  public BookDetailResponse edit(int id, BookRequest request) {
    BookRequest validated = validate(request);
    BookEntity book = books.lockActive(id).orElseThrow(CatalogServiceImpl::notFound);
    mapper.update(validated, book);
    evictCache();
    return detailOf(book);
  }

  @Override
  @Transactional
  public void archive(int id) {
    books.lockActive(id).orElseThrow(CatalogServiceImpl::notFound).archive();
    evictCache();
  }

  @Override
  @Transactional
  public BookDetailResponse addVariant(int id, VariantRequest request) {
    if (request == null || request.volume() < 1 || request.quantity() < 0
        || request.price() < 1 || request.price() > 100000000) {
      throw new BusinessException(400, "Tập, giá hoặc số lượng không hợp lệ");
    }
    String edition = required(request.edition(), 80);
    BookEntity book = books.lockActive(id).orElseThrow(CatalogServiceImpl::notFound);
    if (inventory.exists(id, request.volume(), edition)) {
      throw new BusinessException(409, "Phiên bản đã tồn tại");
    }
    var variant = new VariantRequest(request.volume(), edition, request.price(), request.quantity());
    inventory.persist(mapper.toEntity(book, variant));
    evictCache();
    return detailOf(book);
  }

  @Override
  @Transactional
  public StockResponse adjustStock(int id, StockAdjustmentRequest request) {
    if (request == null) throw new BusinessException(400, "Vui lòng nhập thông tin điều chỉnh kho");
    Integer price = request.price();
    if (price != null && (price < 1 || price > 100000000)) {
      throw new BusinessException(400, "Giá không hợp lệ");
    }
    int bookId = inventory.bookIdsForSkus(List.of(id)).stream().findFirst()
        .orElseThrow(CatalogServiceImpl::notFound);
    books.lockActive(bookId).orElseThrow(CatalogServiceImpl::notFound);
    var sku = inventory.lockStock(id).orElseThrow(CatalogServiceImpl::notFound);
    long quantity = (long) sku.getOnHand() + request.delta();
    if (quantity < sku.getHeld() || quantity > Integer.MAX_VALUE) {
      throw new BusinessException(409, "Điều chỉnh vượt số lượng khả dụng");
    }
    sku.setOnHand((int) quantity);
    if (price != null) sku.setPrice(price);
    evictCache();
    return mapper.toStock(sku);
  }

  @Override
  public void evictCache() {
    summaryCache.invalidateAll();
    detailCache.invalidateAll();
  }

  private BookDetailResponse detailOf(BookEntity book) {
    return mapper.toDetail(book, inventory.variants(book.getId()));
  }

  private static BookRequest validate(BookRequest book) {
    if (book == null) throw new BusinessException(400, "Vui lòng nhập thông tin bộ truyện");
    return new BookRequest(
        required(book.title(), 150), required(book.author(), 100),
        required(book.genre(), 80), required(book.description(), 4000));
  }

  private static BusinessException notFound() {
    return new BusinessException(404, "Không tìm thấy dữ liệu");
  }
}
