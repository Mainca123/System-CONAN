package vn.conan.modules.orders.application;

import java.util.List;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.OrderResponse;

public interface OrderService {
  OrderResponse place(String owner, String key, CheckoutRequest request);

  List<OrderResponse> history(String owner);

  List<OrderResponse> adminList();

  OrderResponse get(String owner, String id);

  OrderResponse confirmReceived(String owner, String id);

  OrderResponse cancel(String owner, String id);

  OrderResponse adminCancel(String id);

  void progress(String id, String next);
}
