package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.orders.domain.ReturnRequestEntity;

@ApplicationScoped
public class ReturnRequestRepository implements PanacheRepositoryBase<ReturnRequestEntity, Integer> {
  public Optional<ReturnRequestEntity> findByOrderId(String orderId) {
    return find("orderId", orderId).firstResultOptional();
  }

  public List<ReturnRequestEntity> listAllOrdered() {
    return listAll(Sort.descending("createdAt", "id"));
  }
}
