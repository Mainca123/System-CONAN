package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.orders.domain.PaymentEntity;

@ApplicationScoped
public class PaymentRepository implements PanacheRepositoryBase<PaymentEntity, Integer> {
  public Optional<PaymentEntity> findByOrderId(String orderId) {
    return find("orderId", orderId).firstResultOptional();
  }

  public List<PaymentEntity> listAllOrdered() {
    return listAll(Sort.descending("updatedAt", "id"));
  }
}
