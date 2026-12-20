"""Bounded-cardinality metrics with one collector per app instance."""
from collections import defaultdict
from contextlib import contextmanager
from threading import Lock
from time import perf_counter

try:
    from prometheus_client import CollectorRegistry, generate_latest
    from prometheus_client.core import Metric
except ModuleNotFoundError:
    CollectorRegistry = None

FAMILIES = {
    "rag_http_requests": ("counter", "Completed HTTP requests."),
    "rag_http_latency_seconds": ("histogram", "HTTP request duration."),
    "rag_stage_seconds": ("histogram", "RAG pipeline stage duration."),
    "rag_indexed_books": ("gauge", "Books in the active vector index."),
    "rag_sync_events": ("counter", "Processed synchronization events."),
}
BUCKETS = (0.005, 0.025, 0.1, 0.5, 1.0, 5.0, 20.0, float("inf"))
CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8"


class Metrics:
    def __init__(self):
        self.lock = Lock()
        self.values = defaultdict(float)
        self.registry = None
        if CollectorRegistry:
            self.registry = CollectorRegistry()
            self.registry.register(self)
        self.books(0)

    def books(self, count):
        with self.lock:
            self.values["rag_indexed_books", "", ()] = count

    def sync(self, event, result="success"):
        self.count("rag_sync_events", (("event", event), ("result", result)))

    def count(self, name, labels):
        with self.lock:
            self.values[name, "_total", labels] += 1

    def observe(self, name, labels, seconds):
        with self.lock:
            self.values[name, "_count", labels] += 1
            self.values[name, "_sum", labels] += seconds
            for bound in BUCKETS:
                key = labels + (("le", "+Inf" if bound == float("inf") else str(bound)),)
                self.values[name, "_bucket", key] += int(seconds <= bound)

    @contextmanager
    def stage(self, name):
        start = perf_counter()
        try:
            yield
        finally:
            self.observe("rag_stage_seconds", (("stage", name),), perf_counter() - start)

    def request(self, method, route, status, elapsed):
        labels = (("method", method), ("route", route))
        self.count("rag_http_requests", labels + (("status", str(status)),))
        self.observe("rag_http_latency_seconds", labels, elapsed)

    def families(self):
        with self.lock:
            values = self.values.copy()
        for name, (kind, description) in FAMILIES.items():
            samples = [(name + suffix, dict(labels), value)
                       for (family, suffix, labels), value in values.items() if family == name]
            yield name, kind, description, samples

    def collect(self):
        for name, kind, description, samples in self.families():
            metric = Metric(name, description, kind)
            for sample, labels, value in samples:
                metric.add_sample(sample, labels, value)
            yield metric

    def render(self):
        if self.registry is not None:
            return generate_latest(self.registry)
        # Minimal installations expose the same samples without the optional exporter.
        lines = []
        for name, kind, description, samples in self.families():
            family = name + "_total" if kind == "counter" else name
            lines.extend([f"# HELP {family} {description}", f"# TYPE {family} {kind}"])
            for sample, labels, value in samples:
                tags = ",".join(f'{k}="{v}"' for k, v in labels.items())
                lines.append(sample + ("{" + tags + "}" if tags else "") + f" {value}")
        return ("\n".join(lines) + "\n").encode()
