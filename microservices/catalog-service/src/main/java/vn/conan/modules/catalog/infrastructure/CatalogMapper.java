package vn.conan.modules.catalog.infrastructure;

import vn.conan.common.config.MappingConfig;

import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.api.BookDetailResponse;
import vn.conan.modules.catalog.api.BookSummaryResponse;
import vn.conan.modules.catalog.api.StockLogResponse;
import vn.conan.modules.catalog.api.StockResponse;
import vn.conan.modules.catalog.api.VariantResponse;
import vn.conan.modules.catalog.domain.BookEntity;
import vn.conan.modules.catalog.domain.PriceQuote;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.domain.StockLogEntity;

@Mapper(config = MappingConfig.class)
public interface CatalogMapper {
  BookEntity toEntity(BookRequest request);

  void update(BookRequest request, @MappingTarget BookEntity book);

  @Mapping(target = "onHand", source = "request.quantity")
  @Mapping(target = "salePercent", expression = "java(request.salePercent() == null ? 0 : request.salePercent())")
  SkuEntity toEntity(BookEntity book, VariantRequest request);

  @Mapping(target = "price", source = "price")
  @Mapping(target = "available", source = "available")
  @Mapping(target = "listPrice", source = "listPrice")
  @Mapping(target = "salePercent", source = "salePercent")
  @Mapping(target = "promotionName", source = "promotionName")
  @Mapping(target = "coverUrl", source = "book.coverUrl")
  BookSummaryResponse toSummary(
      BookEntity book, Integer price, long available,
      Integer listPrice, Integer salePercent, String promotionName);

  @Mapping(target = "variants", source = "variants")
  @Mapping(target = "coverUrl", source = "book.coverUrl")
  @Mapping(target = "previewJson", source = "book.previewJson")
  BookDetailResponse toDetail(BookEntity book, List<VariantResponse> variants);

  @Mapping(target = "id", source = "sku.id")
  @Mapping(target = "price", source = "quote.effectivePrice")
  @Mapping(target = "listPrice", source = "quote.listPrice")
  @Mapping(target = "regularPrice", source = "quote.regularPrice")
  @Mapping(target = "salePercent", source = "sku.salePercent")
  @Mapping(target = "savingsPercent", expression = "java(quote.savingsPercent())")
  @Mapping(target = "promotion", source = "quote.promotion")
  VariantResponse toVariant(SkuEntity sku, PriceQuote quote);

  StockResponse toStock(SkuEntity sku);

  StockLogResponse toStockLog(StockLogEntity entity);
}
