package vn.conan.modules.catalog.application;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import vn.conan.common.events.RabbitEventBus;
import vn.conan.common.internal.*;
import com.rabbitmq.client.Channel;
import jakarta.inject.Inject;
import vn.conan.common.domain.BusinessException;

@ApplicationScoped
public class CatalogEvents extends RabbitEventBus {
  @Override protected String table() { return "catalog_event_outbox"; }

  @Scheduled(every = "2s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void poll() { tick(); }

  @Override @Transactional
  protected void dispatchBatch() { publishPending(); }

  @Inject CatalogService catalog;
  @Inject ReservationService reservations;

  @Override
  protected void receive(Channel channel) throws Exception {
    for (int i = 0; i < 20; i++) {
      var delivery = channel.basicGet(ORDER_QUEUE, false);
      if (delivery == null) return;
      long tag = delivery.getEnvelope().getDeliveryTag();
      try {
        var event = json.readValue(delivery.getBody(), OrderEvent.class);
        var request = new InternalStockMutationRequest(event.orderId(), event.actor(), event.reason(), event.items());
        switch (delivery.getEnvelope().getRoutingKey()) {
          // Payment confirms the order. Physical stock is deducted when staff ship it.
          case "order.paid" -> catalog.evictCache();
          case "order.cancelled" -> reservations.mutate(ReservationService.Action.RELEASE, request);
          case "order.returned" -> reservations.mutate(ReservationService.Action.RESTOCK, request);
          default -> throw new IllegalArgumentException("Unknown order event");
        }
        channel.basicAck(tag, false);
      } catch (com.fasterxml.jackson.core.JsonProcessingException | IllegalArgumentException malformed) {
        channel.basicReject(tag, false);
      } catch (BusinessException rejected) {
        if (rejected.status() >= 500) throw rejected;
        channel.basicReject(tag, false);
      }
    }
  }
}
