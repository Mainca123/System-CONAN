package vn.conan.common.events;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rabbitmq.client.*;
import jakarta.annotation.PreDestroy;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import javax.sql.DataSource;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/** The request transaction only writes the outbox. The scheduled worker owns the AMQP channel. */
public abstract class RabbitEventBus {
  protected static final String EXCHANGE = "conan.events";
  protected static final String ORDER_QUEUE = "catalog.order.events";
  private static final AMQP.BasicProperties JSON = new AMQP.BasicProperties.Builder()
      .contentType("application/json").contentEncoding("utf-8").deliveryMode(2).build();
  private static final Logger LOG = Logger.getLogger(RabbitEventBus.class);
  @ConfigProperty(name = "conan.rabbitmq.enabled") protected boolean enabled;
  @ConfigProperty(name = "conan.rabbitmq.host") String host;
  @ConfigProperty(name = "conan.rabbitmq.port") int port;
  @ConfigProperty(name = "conan.rabbitmq.user") String user;
  @ConfigProperty(name = "conan.rabbitmq.password") String password;
  @Inject protected ObjectMapper json;
  @Inject DataSource dataSource;
  private Connection connection;
  private Channel channel;
  // Only expose a fully declared/bound channel. Probes must never wait on the worker lock.
  private volatile Channel readyChannel;
  private long nextAttempt;

  protected abstract String table();
  protected abstract void dispatchBatch() throws Exception;

  public boolean isEnabled() { return enabled; }

  public boolean isConnected() {
    Channel current = readyChannel;
    return current != null && current.isOpen();
  }

  public void enqueue(String key, Object event) {
    if (!enabled) return;
    try (var c = dataSource.getConnection();
         var insert = c.prepareStatement("INSERT INTO " + table() + "(routing_key,payload) VALUES (?,?)")) {
      insert.setString(1, key);
      insert.setString(2, json.writeValueAsString(event));
      insert.executeUpdate();
    } catch (Exception e) { throw new IllegalStateException("Cannot save event", e); }
  }

  protected synchronized void tick() {
    if (!enabled || System.currentTimeMillis() < nextAttempt) return;
    try {
      if (channel == null || !channel.isOpen()) connect();
      dispatchBatch();
      receive(channel);
    } catch (Exception e) {
      LOG.warnf("Event worker will retry in 10 seconds: %s", e.getMessage());
      close();
      nextAttempt = System.currentTimeMillis() + 10_000;
    }
  }

  protected void receive(Channel channel) throws Exception {}

  private void connect() throws Exception {
    close();
    var factory = new ConnectionFactory();
    factory.setHost(host);
    factory.setPort(port);
    factory.setUsername(user);
    factory.setPassword(password);
    factory.setConnectionTimeout(2000);
    factory.setHandshakeTimeout(3000);
    factory.setChannelRpcTimeout(5000);
    factory.setAutomaticRecoveryEnabled(false);
    connection = factory.newConnection();
    channel = connection.createChannel();
    channel.exchangeDeclare(EXCHANGE, BuiltinExchangeType.TOPIC, true);
    bind(ORDER_QUEUE, "order.paid", "order.cancelled", "order.returned");
    bind("rag.order.events", "order.paid");
    bind("rag.catalog.sync", "catalog.book.upserted", "catalog.book.deleted");
    channel.confirmSelect();
    readyChannel = channel;
  }

  private void bind(String queue, String... keys) throws java.io.IOException {
    channel.queueDeclare(queue, true, false, false, null);
    for (String key : keys) channel.queueBind(queue, EXCHANGE, key);
  }

  protected void publishPending() {
    try (var c = dataSource.getConnection();
         var select = c.prepareStatement("SELECT id,routing_key,payload FROM " + table() + " ORDER BY id LIMIT 20 FOR UPDATE");
         var delete = c.prepareStatement("DELETE FROM " + table() + " WHERE id=?");
         var rows = select.executeQuery()) {
      while (rows.next()) {
        channel.basicPublish(EXCHANGE, rows.getString(2), JSON,
            rows.getString(3).getBytes(StandardCharsets.UTF_8));
        channel.waitForConfirmsOrDie(3000);
        delete.setLong(1, rows.getLong(1));
        delete.executeUpdate();
      }
    } catch (Exception e) {
      if (e instanceof InterruptedException) Thread.currentThread().interrupt();
      throw new IllegalStateException("Event delivery failed", e);
    }
  }

  @PreDestroy
  protected synchronized void close() {
    readyChannel = null;
    if (connection != null) connection.abort();
    channel = null;
    connection = null;
  }
}
