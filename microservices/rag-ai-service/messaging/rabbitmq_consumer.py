import json
import logging
import os
from threading import Event, Thread

from config import flag
from models import Book

log = logging.getLogger(__name__)
BINDINGS = {"rag.catalog.sync": ["catalog.book.upserted", "catalog.book.deleted"], "rag.order.events": ["order.paid"]}


class RabbitConsumer:
    def __init__(self, services):
        self.services = services
        self.stop_event = Event()
        self.thread = None
        self.status = "disabled"

    def start(self):
        if flag("RABBITMQ_ENABLED", True):
            self.status = "connecting"
            self.thread = Thread(target=self.run, name="rag-rabbitmq", daemon=True)
            self.thread.start()

    def receive(self, channel, method, properties, body):
        key = method.routing_key
        try:
            data = json.loads(body)
            if not isinstance(data, dict):
                raise ValueError("Expected an event object")
            if key == "catalog.book.upserted":
                book = Book.model_validate(data)
            elif key == "catalog.book.deleted":
                book_id = int(data["bookId"])
                if book_id < 1:
                    raise ValueError("Invalid book ID")
            elif key != "order.paid" or not data.get("orderId"):
                raise ValueError("Invalid order event")
        except (ValueError, TypeError, KeyError) as err:
            self.services.metrics.sync(key, "invalid")
            log.warning("Invalid %s event (%s)", key, type(err).__name__)
            channel.basic_reject(delivery_tag=method.delivery_tag, requeue=False)
            return
        # Exceptions here close the connection with the event unacked for broker redelivery.
        if key == "catalog.book.upserted":
            self.services.sync([book], key)
        elif key == "catalog.book.deleted":
            self.services.delete(book_id, key)
        else:
            self.services.refresh(key)
        channel.basic_ack(delivery_tag=method.delivery_tag)

    def run(self):
        try:
            import pika
        except ImportError:
            self.status = "unavailable"
            log.warning("RabbitMQ consumer requires pika")
            return
        delay = 1
        while not self.stop_event.is_set():
            connection = None
            try:
                params = pika.ConnectionParameters(host=os.getenv("RABBITMQ_HOST", "rabbitmq"),
                    port=int(os.getenv("RABBITMQ_PORT", "5672")), credentials=pika.PlainCredentials(
                        os.getenv("RABBITMQ_USER", "conan"), os.getenv("RABBITMQ_PASSWORD", "conan123")),
                    socket_timeout=4, stack_timeout=8, heartbeat=120, blocked_connection_timeout=10)
                connection = pika.BlockingConnection(params)
                channel = connection.channel()
                channel.exchange_declare(exchange="conan.events", exchange_type="topic", durable=True)
                channel.basic_qos(prefetch_count=1)
                for queue, keys in BINDINGS.items():
                    channel.queue_declare(queue=queue, durable=True)
                    for key in keys:
                        channel.queue_bind(queue=queue, exchange="conan.events", routing_key=key)
                    channel.basic_consume(queue=queue, on_message_callback=self.receive)
                self.status = "connected"
                while not self.stop_event.is_set():
                    connection.process_data_events(time_limit=0.5)
                    delay = 1
            except Exception as err:
                self.status = "retrying"
                log.warning("RabbitMQ retry (%s)", type(err).__name__)
            finally:
                if connection and connection.is_open:
                    try:
                        connection.close()
                    except pika.exceptions.AMQPError:
                        pass
            self.stop_event.wait(delay)
            delay = min(30, delay * 2)

    def stop(self):
        self.stop_event.set()
        if self.thread:
            self.thread.join()
