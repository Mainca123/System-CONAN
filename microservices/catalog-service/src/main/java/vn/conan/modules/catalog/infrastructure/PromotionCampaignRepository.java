package vn.conan.modules.catalog.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.catalog.domain.PromotionCampaignEntity;
import vn.conan.modules.catalog.domain.PromotionStatus;

@ApplicationScoped
public class PromotionCampaignRepository implements PanacheRepositoryBase<PromotionCampaignEntity, Integer> {
  public List<PromotionCampaignEntity> listAllWithTargets() {
    return getEntityManager().createQuery("""
        select distinct c from PromotionCampaignEntity c
        left join fetch c.targets
        order by c.id desc
        """, PromotionCampaignEntity.class)
        .getResultList();
  }

  public Optional<PromotionCampaignEntity> findByIdWithTargets(int id) {
    return getEntityManager().createQuery("""
        select distinct c from PromotionCampaignEntity c
        left join fetch c.targets
        where c.id = :id
        """, PromotionCampaignEntity.class)
        .setParameter("id", id)
        .getResultStream()
        .findFirst();
  }

  public List<PromotionCampaignEntity> findRunningWithTargets(Instant now) {
    return getEntityManager().createQuery("""
        select distinct c from PromotionCampaignEntity c
        left join fetch c.targets
        where c.status = :status
          and c.startAt <= :now
          and c.endAt > :now
          and (c.usageLimit is null or c.usedCount < c.usageLimit)
        order by c.id asc
        """, PromotionCampaignEntity.class)
        .setParameter("status", PromotionStatus.ACTIVE)
        .setParameter("now", now)
        .getResultList();
  }

  public int claimUse(int id, int expectedVersion, Instant now) {
    return getEntityManager().createQuery("""
        update PromotionCampaignEntity c
        set c.usedCount = c.usedCount + 1,
            c.version = c.version + 1
        where c.id = :id
          and c.version = :version
          and c.status = :status
          and c.startAt <= :now
          and c.endAt > :now
          and (c.usageLimit is null or c.usedCount < c.usageLimit)
        """)
        .setParameter("id", id)
        .setParameter("version", expectedVersion)
        .setParameter("status", PromotionStatus.ACTIVE)
        .setParameter("now", now)
        .executeUpdate();
  }
}
