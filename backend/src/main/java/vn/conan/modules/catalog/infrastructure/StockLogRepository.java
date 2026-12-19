package vn.conan.modules.catalog.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import vn.conan.modules.catalog.domain.StockLogEntity;

@ApplicationScoped
public class StockLogRepository implements PanacheRepositoryBase<StockLogEntity, Integer> {
  public List<StockLogEntity> recent(int limit) {
    return findAll(Sort.descending("createdAt", "id")).page(0, Math.max(1, Math.min(200, limit))).list();
  }
}
