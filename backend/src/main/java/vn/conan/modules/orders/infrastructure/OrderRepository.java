package vn.conan.modules.orders.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.orders.domain.Checkout;
import vn.conan.modules.orders.domain.OrderStatus;
import vn.conan.modules.orders.domain.PurchaseEntity;

@ApplicationScoped
public class OrderRepository implements PanacheRepositoryBase<PurchaseEntity, String> {
  public void insertIfAbsent(String id, String owner, String key, String hash, Checkout input, String lines) {
    // The unique owner/key constraint serializes concurrent requests with the same key.
    getEntityManager().createNativeQuery("""
        INSERT INTO purchases(id,owner,request_key,request_hash,recipient,address,phone,payment,status,lines_json)
        VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'PENDING',?9) ON DUPLICATE KEY UPDATE id=id
        """)
        .setParameter(1, id)
        .setParameter(2, owner)
        .setParameter(3, key)
        .setParameter(4, hash)
        .setParameter(5, input.recipient())
        .setParameter(6, input.address())
        .setParameter(7, input.phone())
        .setParameter(8, input.payment())
        .setParameter(9, lines)
        .executeUpdate();
  }

  public PurchaseEntity findRequest(String owner, String key) {
    // Use plain FOR UPDATE (without Hibernate 7's "FOR UPDATE OF <alias>") for TiDB compatibility.
    return (PurchaseEntity) getEntityManager().createNativeQuery("""
        SELECT * FROM purchases WHERE owner = ?1 AND request_key = ?2 FOR UPDATE
        """, PurchaseEntity.class)
        .setParameter(1, owner)
        .setParameter(2, key)
        .getSingleResult();
  }

  public Optional<PurchaseEntity> findOwned(String owner, String id) {
    return find("owner = ?1 and id = ?2", owner, id).firstResultOptional();
  }

  @SuppressWarnings("unchecked")
  public Optional<PurchaseEntity> lockById(String id) {
    List<PurchaseEntity> rows = getEntityManager().createNativeQuery("""
        SELECT * FROM purchases WHERE id = ?1 FOR UPDATE
        """, PurchaseEntity.class)
        .setParameter(1, id)
        .getResultList();
    return rows.stream().findFirst();
  }

  @SuppressWarnings("unchecked")
  public Optional<PurchaseEntity> lockByOrderCode(String orderCode) {
    if (orderCode == null || orderCode.isBlank()) return Optional.empty();
    List<PurchaseEntity> rows = getEntityManager().createNativeQuery("""
        SELECT * FROM purchases WHERE order_code = ?1 FOR UPDATE
        """, PurchaseEntity.class)
        .setParameter(1, orderCode.strip())
        .getResultList();
    return rows.stream().findFirst();
  }

  public List<PurchaseEntity> findExpiredPending(java.time.Instant now) {
    return list("status = ?1 and paymentDeadline is not null and paymentDeadline < ?2",
        OrderStatus.PENDING, now);
  }

  public List<PurchaseEntity> forOwner(String owner) {
    return list("owner", Sort.descending("created"), owner);
  }

  public List<PurchaseEntity> all() {
    return listAll(Sort.descending("created"));
  }

  public boolean progress(String id, OrderStatus previous, OrderStatus next) {
    return update("status = ?1 where id = ?2 and status = ?3", next, id, previous) == 1;
  }

  public boolean confirmReceived(String owner, String id) {
    return update("status = ?1 where id = ?2 and owner = ?3 and status = ?4",
        OrderStatus.COMPLETED, id, owner, OrderStatus.DELIVERED) == 1;
  }
}
