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
import vn.conan.modules.catalog.api.StockResponse;
import vn.conan.modules.catalog.api.VariantResponse;
import vn.conan.modules.catalog.domain.BookEntity;
import vn.conan.modules.catalog.domain.SkuEntity;

@Mapper(config = MappingConfig.class)
public interface CatalogMapper {
  BookEntity toEntity(BookRequest request);

  void update(BookRequest request, @MappingTarget BookEntity book);

  @Mapping(target = "onHand", source = "request.quantity")
  SkuEntity toEntity(BookEntity book, VariantRequest request);

  @Mapping(target = "price", source = "price")
  @Mapping(target = "available", source = "available")
  BookSummaryResponse toSummary(BookEntity book, Integer price, long available);

  @Mapping(target = "variants", source = "variants")
  BookDetailResponse toDetail(BookEntity book, List<SkuEntity> variants);

  VariantResponse toVariant(SkuEntity sku);

  StockResponse toStock(SkuEntity sku);
}
