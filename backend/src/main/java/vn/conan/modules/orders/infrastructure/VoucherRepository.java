package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import vn.conan.modules.orders.domain.VoucherEntity;
import vn.conan.modules.orders.domain.VoucherVisibility;

@ApplicationScoped
public class VoucherRepository implements PanacheRepositoryBase<VoucherEntity, Integer> {
  public List<VoucherEntity> listAllOrdered() {
    return listAll(Sort.descending("id"));
  }

  public List<VoucherEntity> listVisibleCatalog() {
    return list("active = true and visibility <> ?1", Sort.by("endDate", "code"), VoucherVisibility.PRIVATE);
  }

  public Optional<VoucherEntity> findByCode(String code) {
    if (code == null || code.isBlank()) return Optional.empty();
    return find("upper(code) = ?1", code.strip().toUpperCase(Locale.ROOT)).firstResultOptional();
  }

  public int decrementQuantityIfAvailable(int id) {
    return getEntityManager().createQuery("""
        update VoucherEntity v
        set v.quantity = v.quantity - 1
        where v.id = :id and v.quantity > 0
        """)
        .setParameter("id", id)
        .executeUpdate();
  }

  public int incrementQuantity(int id) {
    return getEntityManager().createQuery("""
        update VoucherEntity v
        set v.quantity = v.quantity + 1
        where v.id = :id
        """)
        .setParameter("id", id)
        .executeUpdate();
  }
}
