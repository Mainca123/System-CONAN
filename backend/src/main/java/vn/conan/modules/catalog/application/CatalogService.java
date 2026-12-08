package vn.conan.modules.catalog.application;

import java.util.List;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.catalog.api.StockAdjustmentRequest;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.api.BookDetailResponse;
import vn.conan.modules.catalog.api.BookSummaryResponse;
import vn.conan.modules.catalog.api.StockResponse;

public interface CatalogService {
  List<BookSummaryResponse> list();

  BookDetailResponse detail(int id);

  BookDetailResponse create(BookRequest request);

  BookDetailResponse edit(int id, BookRequest request);

  void archive(int id);

  BookDetailResponse addVariant(int id, VariantRequest request);

  StockResponse adjustStock(int id, StockAdjustmentRequest request);

  void evictCache();
}
