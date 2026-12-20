package vn.conan.modules.orders.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.*;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.util.List;
import org.eclipse.microprofile.rest.client.inject.RestClient;
import org.jboss.logging.Logger;
import vn.conan.common.internal.InternalStockMutationRequest;
import vn.conan.modules.orders.infrastructure.CatalogClient;

/** Commit the requested stock transition with the order, then deliver it synchronously.
 * A lost response or a worker restart leaves the command available for redelivery. */
@ApplicationScoped
public class StockCommands {
  public enum Action { COMMIT, RELEASE, RESTOCK }
  public record Ready(String orderId) {}
  private static final Logger LOG = Logger.getLogger(StockCommands.class);
  @Inject EntityManager db;
  @Inject ObjectMapper json;
  @Inject @RestClient CatalogClient client;
  @Inject Event<Ready> ready;

  @Transactional(Transactional.TxType.MANDATORY)
  public void submit(Action action, InternalStockMutationRequest request) {
    try {
      db.createNativeQuery("INSERT INTO order_stock_commands(order_id,action,payload) VALUES (?1,?2,?3)")
          .setParameter(1, request.orderId()).setParameter(2, action.name())
          .setParameter(3, json.writeValueAsString(request)).executeUpdate();
    } catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    ready.fire(new Ready(request.orderId()));
  }

  void committed(@Observes(during = TransactionPhase.AFTER_SUCCESS) Ready event) {
    attempt(event.orderId());
  }

  @Scheduled(every = "10s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  @Transactional
  void retry() {
    @SuppressWarnings("unchecked")
    List<String> pending = db.createNativeQuery(
        "SELECT order_id FROM order_stock_commands GROUP BY order_id ORDER BY MIN(id) LIMIT 100", String.class)
        .getResultList();
    pending.forEach(this::attempt);
  }

  private void attempt(String orderId) {
    try { deliver(orderId); }
    catch (RuntimeException e) { LOG.warnf("Stock command for %s is pending: %s", orderId, e.getMessage()); }
  }

  @Transactional(Transactional.TxType.REQUIRES_NEW)
  public void deliver(String orderId) {
    // Two processes may wake up for the same order. Lock and drain it in creation order.
    @SuppressWarnings("unchecked")
    List<Object[]> rows = db.createNativeQuery(
        "SELECT id,action,payload FROM order_stock_commands WHERE order_id=?1 ORDER BY id FOR UPDATE")
        .setParameter(1, orderId).getResultList();
    for (Object[] row : rows) {
      try {
        var request = json.readValue((String) row[2], InternalStockMutationRequest.class);
        switch (Action.valueOf((String) row[1])) {
          case COMMIT -> client.commit(request);
          case RELEASE -> client.release(request);
          case RESTOCK -> client.restock(request);
        }
      } catch (JsonProcessingException e) { throw new IllegalStateException(e); }
      db.createNativeQuery("DELETE FROM order_stock_commands WHERE id=?1").setParameter(1, row[0]).executeUpdate();
    }
  }
}
