package vn.conan.modules.catalog.application;

import static vn.conan.common.domain.Validation.required;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.api.GenreRequest;
import vn.conan.modules.catalog.api.GenreResponse;
import vn.conan.modules.catalog.domain.BookEntity;
import vn.conan.modules.catalog.domain.GenreEntity;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.GenreRepository;

@ApplicationScoped
public class GenreServiceImpl implements GenreService {
  private final GenreRepository genres;
  private final CatalogRepository books;
  private final CatalogService catalog;

  @Inject
  public GenreServiceImpl(GenreRepository genres, CatalogRepository books, CatalogService catalog) {
    this.genres = genres;
    this.books = books;
    this.catalog = catalog;
  }

  @Override
  @Transactional
  public List<GenreResponse> listPublic() {
    Map<String, Long> counts = activeBookCountsByGenre();
    return genres.listActive().stream().map(g -> toResponse(g, counts)).toList();
  }

  @Override
  @Transactional
  public List<GenreResponse> listAll() {
    Map<String, Long> counts = activeBookCountsByGenre();
    return genres.listAllSorted().stream().map(g -> toResponse(g, counts)).toList();
  }

  @Override
  @Transactional
  public GenreResponse create(GenreRequest request) {
    if (request == null) throw new BusinessException(400, "Vui lòng nhập thông tin thể loại.");
    String name = required(request.name(), 80);
    String description = cleanDescription(request.description());
    if (genres.findByNameIgnoreCase(name).isPresent()) {
      throw new BusinessException(409, "Thể loại này đã tồn tại.");
    }
    GenreEntity entity = new GenreEntity(name, description);
    genres.persist(entity);
    return toResponse(entity, activeBookCountsByGenre());
  }

  @Override
  @Transactional
  public GenreResponse update(int id, GenreRequest request) {
    if (request == null) throw new BusinessException(400, "Vui lòng nhập thông tin thể loại.");
    GenreEntity entity = genres.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy thể loại."));
    String name = required(request.name(), 80);
    String description = cleanDescription(request.description());
    genres.findByNameIgnoreCase(name)
        .filter(existing -> !existing.getId().equals(entity.getId()))
        .ifPresent(existing -> {
          throw new BusinessException(409, "Tên thể loại này đã được sử dụng.");
        });
    String previousName = entity.getName();
    entity.setName(name);
    entity.setDescription(description);
    if (!previousName.equals(name)) {
      String prevKey = normalize(previousName);
      boolean renamedAnyBook = false;
      for (BookEntity book : books.listAll()) {
        if (book.getGenre() != null && normalize(book.getGenre()).equals(prevKey)) {
          book.setGenre(name);
          renamedAnyBook = true;
        }
      }
      if (renamedAnyBook) {
        catalog.evictCache();
      }
    }
    return toResponse(entity, activeBookCountsByGenre());
  }

  @Override
  @Transactional
  public GenreResponse setActive(int id, boolean active) {
    GenreEntity entity = genres.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy thể loại."));
    entity.setActive(active);
    return toResponse(entity, activeBookCountsByGenre());
  }

  @Override
  @Transactional
  public void delete(int id) {
    GenreEntity entity = genres.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy thể loại."));
    long count = activeBookCountsByGenre().getOrDefault(normalize(entity.getName()), 0L);
    if (count > 0) {
      throw new BusinessException(
          409, "Không thể xóa thể loại đang có bộ truyện sử dụng. Bạn có thể tạm ẩn thể loại này.");
    }
    genres.delete(entity);
  }

  private Map<String, Long> activeBookCountsByGenre() {
    Map<String, Long> counts = new HashMap<>();
    for (BookEntity book : books.list("active", true)) {
      if (book.getGenre() == null || book.getGenre().isBlank()) continue;
      String key = normalize(book.getGenre());
      counts.merge(key, 1L, Long::sum);
    }
    return counts;
  }

  private static GenreResponse toResponse(GenreEntity entity, Map<String, Long> counts) {
    long count = counts.getOrDefault(normalize(entity.getName()), 0L);
    return new GenreResponse(
        entity.getId(),
        entity.getName(),
        entity.getDescription(),
        entity.isActive(),
        count,
        entity.getCreatedAt(),
        entity.getUpdatedAt());
  }

  private static String cleanDescription(String value) {
    if (value == null || value.isBlank()) return null;
    String cleaned = value.strip();
    if (cleaned.length() > 300) {
      throw new BusinessException(400, "Mô tả thể loại tối đa 300 ký tự.");
    }
    return cleaned;
  }

  private static String normalize(String value) {
    return value.strip().toLowerCase(Locale.ROOT);
  }
}
