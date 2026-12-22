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
    (("doanh thu", "doanh so", "tong thu", "tien ban sach", "thu duoc bao nhieu"), "REVENUE", "orders",
     {"totalRevenue": "Tổng doanh thu", "todayRevenue": "Doanh thu hôm nay"}),
    (("don hang", "so don", "trang thai don", "bao nhieu don", "don cho", "don da huy"), "ORDERS", "orders",
     {"totalOrders": "Tổng đơn hàng", "pendingOrders": "Đơn đang chờ", "confirmedOrders": "Đơn đã xác nhận",
      "completedOrders": "Đơn hoàn tất", "cancelledOrders": "Đơn đã hủy"}),
    (("hoan tra", "tra hang", "hoan tien", "doi tra", "don hoan", "yeu cau tra"), "RETURNS", "orders",
     {"pendingReturns": "Yêu cầu hoàn trả đang chờ"}),
    (("doi soat", "thanh toan", "giao dich"), "GENERAL", "orders",
     {"unreconciledPayments": "Thanh toán chưa đối soát"}),
    (("ton kho", "hang ton", "sap het", "het hang", "con trong kho", "kiem kho", "ton thap"), "INVENTORY", "catalog",
     {"totalBooks": "Đầu sách", "totalSkus": "Phiên bản", "lowStockSkus": "Phiên bản sắp hết hàng",
      "outOfStockSkus": "Phiên bản hết hàng"}),
    (("khuyen mai", "giam gia", "uu dai", "chien dich"), "PROMOTIONS", "catalog",
     {"activePromotions": "Khuyến mãi đang hoạt động"}),
]
# The four primary counters above remain available on older order services.
OTHER_STATUSES = {
    "CONFIRMING": "Đang xác nhận", "RELEASING": "Đang giải phóng tồn kho",
    "SHIPPED": "Đang giao", "DELIVERED": "Đã giao", "RETURN_REQUESTED": "Đã yêu cầu trả hàng",
    "RETURNED": "Đã trả hàng", "REFUNDED": "Đã hoàn tiền", "OUT_OF_STOCK": "Thiếu hàng",
    "PAYMENT_FAILED": "Thanh toán thất bại", "EXPIRED": "Đã hết hạn",
}
OVERVIEW = ("tong quan", "tong hop", "bao cao kinh doanh", "tinh hinh kinh doanh", "hoat dong nha sach",
            "bao cao hien tai", "bao cao hom nay", "toan canh")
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
    if len(reports) > 1 or mentions(q, OVERVIEW):
        reports = REPORTS
    if not reports or mentions(q, REFUSE):
        return dict(answer="Mình chỉ có thể tra cứu số liệu kinh doanh hiện có của nhà sách.",
                    intent="GENERAL", metrics={}, refused=True)
    intent = reports[0][1] if len(reports) == 1 else "OVERVIEW"
    urls = {"catalog": services.catalog + "/internal/catalog/summary",
            "orders": services.orders + "/internal/orders/business-metrics"}
    data, metrics, lines = {}, {}, []
    for _, section, service, fields in reports:
        if service not in data:
            try:
                item = services.fetch(urls[service])
                data[service] = item if isinstance(item, dict) else {}
            except (httpx.HTTPError, ValueError):
                data[service] = {}
        row = data[service]
        for key, label in fields.items():
            if type(row.get(key)) is int:
                metrics[key] = row[key]
                unit = " đ" if section == "REVENUE" else ""
                lines.append(f"{label}: {row[key]:,}{unit}".replace(",", "."))
        if not any(k in metrics for k in fields):
            lines.append("Chưa lấy được số liệu trực tiếp: " + next(iter(fields.values())).lower())
        if section == "ORDERS" and isinstance(row.get("ordersByStatus"), dict):
            for status, label in OTHER_STATUSES.items():
                count = row["ordersByStatus"].get(status)
                if type(count) is int and count > 0:
                    key = status.lower().split("_")
                    metrics[key[0] + "".join(part.title() for part in key[1:]) + "Orders"] = count
                    lines.append(f"{label}: {count:,}".replace(",", "."))
        if section == "INVENTORY" and isinstance(row.get("lowStockItems"), list):
            for sku in row["lowStockItems"][:5]:
                if isinstance(sku, dict) and isinstance(sku.get("title"), str) and type(sku.get("available")) is int:
                    lines.append(f'{sku["title"]} ({sku.get("format", "")}): còn {sku["available"]} cuốn')
    heading = "Tổng quan kinh doanh của Nhà sách Conan" if intent == "OVERVIEW" else "Số liệu hiện tại của Nhà sách Conan"
    return dict(answer=heading + "\n" + "\n".join("• " + line for line in lines),
                intent=intent, metrics=metrics, refused=False)
