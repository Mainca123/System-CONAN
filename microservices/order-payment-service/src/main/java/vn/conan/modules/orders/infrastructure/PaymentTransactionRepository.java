package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.orders.domain.PaymentTransactionEntity;

@ApplicationScoped
public class PaymentTransactionRepository implements PanacheRepositoryBase<PaymentTransactionEntity, Integer> {
  public Optional<PaymentTransactionEntity> findByTransactionId(String transactionId) {
    return find("transactionId", transactionId).firstResultOptional();
  }

  public List<PaymentTransactionEntity> recent(int limit) {
    return findAll(Sort.descending("receivedAt", "id")).page(0, Math.max(1, Math.min(200, limit))).list();
  }
}
