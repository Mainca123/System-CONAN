package vn.conan.modules.orders.infrastructure;

import vn.conan.common.config.MappingConfig;

import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.conan.modules.orders.domain.Checkout;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.OrderResponse;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.catalog.domain.SkuEntity;

@Mapper(config = MappingConfig.class)
public interface OrderMapper {
  @Mapping(target = "address", source = "address")
  Checkout toCommand(CheckoutRequest request, String address);

  @Mapping(target = "sku", source = "sku.id")
  @Mapping(target = "qty", source = "quantity")
  @Mapping(target = "title", source = "sku.book.title")
  OrderLineResponse toLine(SkuEntity sku, int quantity);

  @Mapping(target = "items", source = "items")
  @Mapping(target = "payment", source = "order.payment")
  OrderResponse toResponse(PurchaseEntity order, List<OrderLineResponse> items);
}
