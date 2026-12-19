package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import vn.conan.modules.orders.domain.OrderStatusHistoryEntity;

@ApplicationScoped
public class OrderStatusHistoryRepository implements PanacheRepositoryBase<OrderStatusHistoryEntity, Integer> {
  public List<OrderStatusHistoryEntity> forOrder(String orderId) {
    return list("orderId", Sort.ascending("changedAt", "id"), orderId);
  }
}
