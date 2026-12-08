import React, { useState } from "react";
import { api, money, status } from "./api";
import BookManager from "./BookManager";
import { OrderLines, OrderMetadata } from "./Orders";
import { useResource } from "./useResource";
import Icon from "./Icon";

const sections = [
  ["Nhận & xử lý đơn", "box"],
  ["Chỉnh sửa sách & kho", "layers"],
];

const orderFilters = [
  ["ALL", "Tất cả"],
  ["CONFIRMED", "Chờ giao (CONFIRMED)"],
  ["SHIPPED", "Đang giao (SHIPPED)"],
  ["DELIVERED", "Đã giao (DELIVERED)"],
  ["FAILED", "Hết hàng / Lỗi"],
];

const failedStatuses = new Set(["OUT_OF_STOCK", "PAYMENT_FAILED", "EXPIRED"]);
const orderDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

/**
 * Bookstore operations console for staff and admins to fulfill orders and manage inventory.
 */
export default function Bookstore({ catalog }) {
  const [page, setPage] = useState("Nhận & xử lý đơn");
  const [orderFilter, setOrderFilter] = useState("ALL");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const orders = useResource(page === "Nhận & xử lý đơn" ? "orders/admin" : null);
  const orderList = orders.data ?? [];

  const confirmedCount = orderList.filter((o) => o.status === "CONFIRMED").length;
  const shippedCount = orderList.filter((o) => o.status === "SHIPPED").length;
  const deliveredCount = orderList.filter((o) => o.status === "DELIVERED").length;

  const filteredOrders = orderList.filter((o) => {
    if (orderFilter === "ALL") return true;
    if (orderFilter === "FAILED") return failedStatuses.has(o.status);
    return o.status === orderFilter;
  });

  async function advanceOrder(order) {
    const nextStatus = order.status === "CONFIRMED" ? "SHIPPED" : "DELIVERED";
    setBusy(true);
    setMsg("");
    setError("");
    try {
      await api("orders/admin/" + encodeURIComponent(order.id), "PATCH", {
        status: nextStatus,
      });
      orders.reload();
      setMsg(
        nextStatus === "SHIPPED"
          ? `Đã xác nhận đơn #${order.id} và bắt đầu giao hàng.`
          : `Đã đánh dấu đơn #${order.id} là Đã giao.`,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-page">
      <div className="page-heading">
        <h1>Nhà sách Conan · Vận hành</h1>
        <p>Tiếp nhận đơn hàng và cập nhật danh mục sách</p>
      </div>

      <div className="admin-layout">
        <div className="admin-navigation panel" role="group" aria-label="Mục nhà sách">
          {sections.map(([p, icon]) => (
            <button
              key={p}
              type="button"
              className={p === page ? "active" : ""}
              disabled={busy}
              aria-pressed={p === page}
              onClick={() => {
                setPage(p);
                setMsg("");
                setError("");
              }}
            >
              <Icon name={icon} size={19} /> {p} <Icon name="chevron" size={15} />
            </button>
          ))}
        </div>

        <div className="admin-content">
          {page === "Nhận & xử lý đơn" && (
            <>
              {msg && (
                <p role="status" className="success-note">
                  <Icon name="check" size={18} /> {msg}
                </p>
              )}
              {error && (
                <p role="alert" className="alert">
                  {error}
                </p>
              )}

              <div className="bookstore-stats" aria-label="Thống kê đơn hàng">
                <div className="stat-card">
                  <small>Chờ giao</small>
                  <strong>{confirmedCount}</strong>
                </div>
                <div className="stat-card">
                  <small>Đang giao</small>
                  <strong>{shippedCount}</strong>
                </div>
                <div className="stat-card">
                  <small>Đã giao</small>
                  <strong>{deliveredCount}</strong>
                </div>
                <div className="stat-card">
                  <small>Tổng đơn</small>
                  <strong>{orderList.length}</strong>
                </div>
              </div>

              <div className="order-filter-bar" role="group" aria-label="Lọc đơn hàng">
                {orderFilters.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={orderFilter === key ? "active" : ""}
                    aria-pressed={orderFilter === key}
                    onClick={() => setOrderFilter(key)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  style={{ marginLeft: "auto" }}
                  onClick={orders.reload}
                  disabled={orders.loading || busy}
                >
                  <Icon name="refresh" size={17} /> Làm mới
                </button>
              </div>

              {orders.loading && !orders.data && (
                <p role="status" className="loading-state">
                  Đang tải đơn hàng…
                </p>
              )}
              {orders.error && (
                <p role="alert" className="alert">
                  {orders.error.message}{" "}
                  <button type="button" onClick={orders.reload}>
                    Thử lại
                  </button>
                </p>
              )}

              {!orders.loading && !orders.error && filteredOrders.length === 0 && (
                <p className="panel">
                  {orderList.length
                    ? "Không có đơn hàng nào khớp bộ lọc trạng thái."
                    : "Chưa có đơn hàng."}
                </p>
              )}

              {filteredOrders.map((o) => (
                <article className="panel order-card" key={o.id}>
                  <div className="heading order-card-head">
                    <div>
                      <small className="order-id">Mã đơn #{o.id}</small>
                      {o.created && (
                        <time dateTime={o.created}>
                          {orderDate.format(new Date(o.created))}
                        </time>
                      )}
                    </div>
                    <h3 className="order-status" data-status={o.status}>
                      <span aria-hidden="true" />
                      {status[o.status] ?? o.status}
                    </h3>
                  </div>
                  <OrderMetadata order={o} />
                  <OrderLines items={o.items ?? []} />
                  <div className="heading order-footer">
                    <span>
                      Tổng đơn hàng <strong>{money(o.total)}</strong>
                    </span>
                    {["CONFIRMED", "SHIPPED"].includes(o.status) && (
                      <button
                        type="button"
                        className="primary"
                        disabled={busy || orders.loading}
                        onClick={() => advanceOrder(o)}
                      >
                        {o.status === "CONFIRMED"
                          ? "Xác nhận & Bắt đầu giao"
                          : "Đánh dấu đã giao"}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </>
          )}

          {page === "Chỉnh sửa sách & kho" && (
            <BookManager catalog={catalog} allowArchive={true} />
          )}
        </div>
      </div>
    </section>
  );
}
