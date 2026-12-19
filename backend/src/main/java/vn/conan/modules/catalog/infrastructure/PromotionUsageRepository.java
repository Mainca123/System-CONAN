package vn.conan.modules.catalog.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import vn.conan.modules.catalog.domain.PromotionUsageEntity;

@ApplicationScoped
public class PromotionUsageRepository implements PanacheRepositoryBase<PromotionUsageEntity, Integer> {
  public boolean existsForOrder(int campaignId, String orderId) {
    return count("campaignId = ?1 and orderId = ?2", campaignId, orderId) != 0;
  }
}
