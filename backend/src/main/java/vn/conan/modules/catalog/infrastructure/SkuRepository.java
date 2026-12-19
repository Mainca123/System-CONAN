package vn.conan.modules.catalog.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.catalog.domain.SkuEntity;

@ApplicationScoped
public class SkuRepository implements PanacheRepositoryBase<SkuEntity, Integer> {
  public List<SkuEntity> variants(int bookId) {
    return list("book.id", Sort.by("volume", "edition"), bookId);
  }

  public List<SkuEntity> listActiveBookVariants() {
    return getEntityManager().createQuery("""
        select s from SkuEntity s
        join fetch s.book b
        where b.active = true
        order by b.id asc, s.volume asc, s.edition asc
        """, SkuEntity.class)
        .getResultList();
  }

  public boolean exists(int bookId, int volume, String edition) {
    return count("book.id = ?1 and volume = ?2 and edition = ?3", bookId, volume, edition) != 0;
  }

  public List<Integer> bookIdsForSkus(List<Integer> skuIds) {
    return getEntityManager().createQuery("""
        select distinct s.book.id from SkuEntity s where s.id in :skuIds order by s.book.id
        """, Integer.class)
        .setParameter("skuIds", skuIds)
        .getResultList();
  }

  @SuppressWarnings("unchecked")
  public Optional<SkuEntity> lockStock(int id) {
    // Use plain FOR UPDATE (without Hibernate 7's "FOR UPDATE OF <alias>") for TiDB compatibility.
    List<SkuEntity> rows = getEntityManager().createNativeQuery("""
        SELECT * FROM sku WHERE id = ?1 FOR UPDATE
        """, SkuEntity.class)
        .setParameter(1, id)
        .getResultList();
    return rows.stream().findFirst();
  }
}
