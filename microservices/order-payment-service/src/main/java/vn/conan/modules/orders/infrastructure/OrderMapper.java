package vn.conan.modules.orders.infrastructure;

import vn.conan.common.config.MappingConfig;

import java.util.List;
import vn.conan.common.internal.InternalSkuQuote;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.conan.modules.orders.domain.Checkout;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.OrderLineResponse;
import vn.conan.modules.orders.api.OrderResponse;
import vn.conan.modules.orders.api.ReturnResponse;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.ReturnRequestEntity;

@Mapper(config = MappingConfig.class)
public interface OrderMapper {
  @Mapping(target = "address", source = "address")
  Checkout toCommand(CheckoutRequest request, String address);

  default OrderLineResponse toLine(InternalSkuQuote quote, int qty) {
    return new OrderLineResponse(quote.skuId(), qty, quote.effectivePrice(), quote.title(), quote.volume(),
        quote.format(), quote.listPrice(), quote.regularPrice(), quote.promotionCampaignId());
  }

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
