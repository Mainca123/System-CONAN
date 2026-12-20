package vn.conan.modules.orders.application;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.*;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.util.List;
import org.eclipse.microprofile.rest.client.inject.RestClient;
import vn.conan.common.internal.*;
import vn.conan.modules.orders.infrastructure.CatalogClient;
import static jakarta.transaction.Transactional.TxType.REQUIRES_NEW;

/** A durable intent covers a lost reserve response, transaction rollback, or process restart. */
@ApplicationScoped
public class CheckoutRecovery {
  public record Attempt(String orderId) {}
  @Inject EntityManager db;
  @Inject ObjectMapper json;
  @Inject @RestClient CatalogClient client;
  @Inject Event<Attempt> attempts;

  @Transactional(REQUIRES_NEW)
  public void remember(String id, List<StockItem> items) {
    try {
      db.createNativeQuery("INSERT INTO checkout_recovery(order_id,items_json) VALUES (?1,?2)")
          .setParameter(1,id).setParameter(2,json.writeValueAsString(items)).executeUpdate();
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException(e); }
  }

  public void enlist(String id, List<StockItem> items) {
    remember(id, items);
    // Deleted on local commit. A rollback restores the intent for compensation.
    db.createNativeQuery("DELETE FROM checkout_recovery WHERE order_id=?1").setParameter(1,id).executeUpdate();
    attempts.fire(new Attempt(id));
  }

  void rolledBack(@Observes(during = TransactionPhase.AFTER_FAILURE) Attempt attempt) {
    compensate(attempt.orderId());
  }

  @Scheduled(every = "60s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  @Transactional
  void recover() {
    @SuppressWarnings("unchecked")
    List<String> ids = db.createNativeQuery("SELECT order_id FROM checkout_recovery WHERE created_at < ?1 ORDER BY created_at LIMIT 50")
        .setParameter(1, java.sql.Timestamp.from(java.time.Instant.now().minusSeconds(60))).getResultList();
    for (String id : ids) compensate(id);
  }

  @Transactional(REQUIRES_NEW)
  public void compensate(String id) {
    var rows = db.createNativeQuery("SELECT items_json FROM checkout_recovery WHERE order_id=?1 FOR UPDATE", String.class)
        .setParameter(1,id).getResultList();
    if (rows.isEmpty()) return;
    try {
      List<StockItem> items = json.readValue((String) rows.get(0), new TypeReference<>() {});
      client.release(new InternalStockMutationRequest(id, "system", "CHECKOUT_ROLLBACK", items));
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException(e); }
    db.createNativeQuery("DELETE FROM checkout_recovery WHERE order_id=?1").setParameter(1,id).executeUpdate();
  }
}
