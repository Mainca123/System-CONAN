package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import vn.conan.modules.orders.domain.UserVoucherEntity;

@ApplicationScoped
public class UserVoucherRepository implements PanacheRepositoryBase<UserVoucherEntity, Integer> {
  public boolean owns(String owner, int voucherId) {
    return count("owner = ?1 and voucherId = ?2", owner, voucherId) > 0;
  }

  public List<UserVoucherEntity> findByOwner(String owner) {
    return list("owner", owner);
  }
}
