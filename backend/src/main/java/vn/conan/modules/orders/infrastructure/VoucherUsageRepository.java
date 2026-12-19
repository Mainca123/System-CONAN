package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.VoucherUsageEntity;

@ApplicationScoped
public class VoucherUsageRepository implements PanacheRepositoryBase<VoucherUsageEntity, Integer> {
  public long countActiveUsageByOwner(int voucherId, String owner) {
    return getEntityManager().createQuery("""
        select count(p) from PurchaseEntity p
        where p.voucherId = :voucherId
          and p.owner = :owner
          and p.status not in :excluded
        """, Long.class)
        .setParameter("voucherId", voucherId)
        .setParameter("owner", owner)
        .setParameter("excluded", List.of(
            OrderStatus.CANCELLED, OrderStatus.OUT_OF_STOCK,
            OrderStatus.PAYMENT_FAILED, OrderStatus.EXPIRED))
        .getSingleResult();
  }

  public void deleteByOrderId(String orderId) {
    delete("orderId", orderId);
  }
}
