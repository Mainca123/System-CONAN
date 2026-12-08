package vn.conan.modules.catalog.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import jakarta.persistence.Tuple;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.catalog.domain.BookEntity;

@ApplicationScoped
public class CatalogRepository implements PanacheRepositoryBase<BookEntity, Integer> {
  public record Summary(BookEntity book, Integer price, long available) {}

  public List<Summary> listSummaries() {
    return getEntityManager().createQuery("""
        select b,
          (select min(s.price) from SkuEntity s where s.book = b),
          (select coalesce(sum(s.onHand - s.held), 0L) from SkuEntity s where s.book = b)
        from BookEntity b where b.active = true order by b.id
        """, Tuple.class)
        .getResultList().stream()
        .map(row -> new Summary(row.get(0, BookEntity.class), row.get(1, Integer.class), row.get(2, Long.class)))
        .toList();
  }

  public Optional<BookEntity> findActive(int id) {
    return find("id = ?1 and active = true", id).firstResultOptional();
  }

  public Optional<BookEntity> lockActive(int id) {
    return find("id = ?1 and active = true", id)
        .withLock(LockModeType.PESSIMISTIC_WRITE)
        .firstResultOptional();
  }
}
