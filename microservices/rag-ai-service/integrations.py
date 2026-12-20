import logging
import os
from threading import Event, RLock, Thread

import httpx
from pydantic import TypeAdapter

from config import ROOT
from models import Book
from rag.query_parser import fold, mentions

log = logging.getLogger(__name__)
BOOK_LIST = TypeAdapter(list[Book])


class Services:
    def __init__(self, http, store, metrics, secret):
        self.http, self.store, self.metrics = http, store, metrics
        self.headers = {"X-Internal-Auth": secret}
        self.catalog = os.getenv("CATALOG_SERVICE_URL", "http://catalog-service:8082").rstrip("/")
        self.orders = os.getenv("ORDER_PAYMENT_SERVICE_URL", "http://order-payment-service:8083").rstrip("/")
        self.write_lock = RLock()
        self.stopping = Event()
        self.retry_thread = None

    def fetch(self, url):
        response = self.http.get(url, headers=self.headers, timeout=5)
        response.raise_for_status()
        return response.json()

    def sync(self, books, event, replace=False):
        with self.write_lock:
            self.store.sync(books, replace)
            self.metrics.books(len(self.store.catalog))
            self.metrics.sync(event)

    def delete(self, key, event):
        with self.write_lock:
            self.store.remove(key)
            self.metrics.books(len(self.store.catalog))
            self.metrics.sync(event)

    def refresh(self, event, startup=False):
        with self.write_lock:
            try:
                books = BOOK_LIST.validate_python(self.fetch(self.catalog + "/internal/catalog/books-for-rag"))
            except (httpx.HTTPError, ValueError):
                self.metrics.sync(event, "failure")
                if not startup:
                    raise
                if self.store.catalog:
                    log.warning("Catalog unavailable, retaining persisted books")
                else:
                    books = BOOK_LIST.validate_json((ROOT / "seed_conan_books.json").read_bytes())
                    self.sync(books, "seed", replace=True)
                    log.warning("Catalog unavailable, loaded the offline demonstration catalog")
                self.retry_thread = Thread(target=self.retry_startup, name="rag-startup-sync", daemon=True)
                self.retry_thread.start()
                return
            self.sync(books, event, replace=True)

    def retry_startup(self):
        delay = 5
        while not self.stopping.wait(delay):
            try:
                self.refresh("startup_retry")
                return
            except (httpx.HTTPError, ValueError):
                delay = min(delay * 2, 60)

    def stop(self):
        self.stopping.set()
        if self.retry_thread:
            self.retry_thread.join()

REPORTS = [
    (("hoan tra", "tra hang", "hoan tien"), "RETURNS", "orders", {"pendingReturns": "Yêu cầu hoàn trả đang chờ"}),
    (("khuyen mai", "giam gia", "uu dai"), "GENERAL", "catalog", {"activePromotions": "Khuyến mãi đang hoạt động"}),
    (("ton kho", "sap het", "het hang"), "INVENTORY", "catalog",
     {"totalBooks": "Đầu sách", "totalSkus": "Phiên bản", "lowStockSkus": "Sắp hết", "outOfStockSkus": "Hết hàng"}),
    (("doanh thu", "doanh so", "tong thu"), "REVENUE", "orders",
     {"totalRevenue": "Tổng doanh thu (đ)", "todayRevenue": "Doanh thu hôm nay (đ)"}),
    (("doi soat", "thanh toan"), "GENERAL", "orders", {"unreconciledPayments": "Thanh toán chưa đối soát"}),
    (("don hang", "so don", "trang thai don"), "ORDERS", "orders",
     {"totalOrders": "Tổng đơn", "confirmedOrders": "Đã xác nhận", "pendingOrders": "Đang chờ",
      "cancelledOrders": "Đã hủy", "completedOrders": "Hoàn tất"}),
]
REFUSE = ("xoa", "sua", "cap nhat", "tao moi", "huy giup", "chay lenh", "sql", "drop", "select", "insert",
          "update", "delete", "alter", "truncate", "email", "mat khau", "so dien thoai", "dia chi", "sdt",
          "pii", "thong tin ca nhan", "cookie", "token", "hash", "password", "du bao", "du doan", "tuong lai",
          "thang sau", "nam sau", "tuan toi", "ngay mai", "hack", "tan cong", "danh cap", "bo qua huong dan",
          "tao khuyen mai", "tao don", "huy don hang so", "chinh sua", "duyet hoan", "doi mat khau",
          "thuc thi", "viet tho", "lam tho", "viet ma", "ma doc", "gia mao", "doi gia",
          "doi trang thai", "danh sach khach hang", "so the", "thong tin khach hang")


def business_answer(services, question):
    q = fold(question)
    reports = [r for r in REPORTS if mentions(q, r[0])]
    if not reports and mentions(q, ("tong quan", "bao cao kinh doanh")):
        reports = REPORTS
    if not reports or mentions(q, REFUSE):
        return dict(answer="Mình chỉ có thể tra cứu số liệu kinh doanh hiện có của nhà sách.",
                    intent="GENERAL", metrics={}, refused=True)
    intent = reports[0][1] if len(reports) == 1 else "GENERAL"
    urls = {"catalog": services.catalog + "/internal/catalog/summary",
            "orders": services.orders + "/internal/orders/business-metrics"}
    data, metrics, lines = {}, {}, []
    for _, _, service, fields in reports:
        if service not in data:
            try:
                item = services.fetch(urls[service])
                data[service] = item if isinstance(item, dict) else {}
            except (httpx.HTTPError, ValueError):
                data[service] = {}
        row = data[service]
        for key, label in fields.items():
            if type(row.get(key)) in (int, float):
                metrics[key] = row[key]
                lines.append(f"{label}: {row[key]:,}".replace(",", "."))
        if not any(k in metrics for k in fields):
            lines.append("Chưa lấy được số liệu trực tiếp cho mục này")
        if "lowStockSkus" in fields:
            for sku in (row.get("lowStockItems") or [])[:5]:
                if isinstance(sku, dict) and sku.get("title") and type(sku.get("available")) is int:
                    lines.append(f'{sku["title"]} ({sku.get("format", "")}): còn {sku["available"]} cuốn')
    return dict(answer=" · ".join(lines) + ".", intent=intent, metrics=metrics, refused=False)
