package vn.conan.modules.orders.infrastructure;

import vn.conan.common.config.MappingConfig;

import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.conan.modules.orders.domain.Checkout;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.OrderResponse;
import vn.conan.modules.orders.api.ReturnResponse;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.ReturnRequestEntity;
import vn.conan.modules.catalog.domain.PriceQuote;
import vn.conan.modules.catalog.domain.SkuEntity;

@Mapper(config = MappingConfig.class)
public interface OrderMapper {
  @Mapping(target = "address", source = "address")
  Checkout toCommand(CheckoutRequest request, String address);

  @Mapping(target = "sku", source = "sku.id")
  @Mapping(target = "qty", source = "quantity")
  @Mapping(target = "title", source = "sku.book.title")
  @Mapping(target = "price", source = "quote.effectivePrice")
  @Mapping(target = "listPrice", source = "quote.listPrice")
  @Mapping(target = "regularPrice", source = "quote.regularPrice")
  @Mapping(target = "promotionId", expression = "java(quote.promotion() == null ? null : quote.promotion().campaignId())")
  OrderLineResponse toLine(SkuEntity sku, int quantity, PriceQuote quote);

  @Mapping(target = "items", source = "items")
  @Mapping(target = "payment", source = "order.payment")
  @Mapping(target = "receivedAmount", source = "receivedAmount")
  @Mapping(target = "reconciliationState", source = "reconciliationState")
  OrderResponse toResponse(
      PurchaseEntity order,
      List<OrderLineResponse> items,
      Long receivedAmount,
      String reconciliationState);

  default OrderResponse toResponse(PurchaseEntity order, List<OrderLineResponse> items) {
    return toResponse(order, items, null, null);
  }

  ReturnResponse toReturnResponse(ReturnRequestEntity entity);
}
