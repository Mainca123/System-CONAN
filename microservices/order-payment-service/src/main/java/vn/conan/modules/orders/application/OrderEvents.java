package vn.conan.modules.orders.application;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import vn.conan.common.events.RabbitEventBus;
import vn.conan.common.internal.*;

@ApplicationScoped
public class OrderEvents extends RabbitEventBus {
  @Override protected String table() { return "orders_event_outbox"; }

  @Scheduled(every = "2s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void poll() { tick(); }

  @Override @Transactional
  protected void dispatchBatch() { publishPending(); }
}
