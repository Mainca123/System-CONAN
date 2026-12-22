import React, { useState } from "react";
import { api, money, status } from "./api";
import BookManager from "./BookManager";
import Icon from "./Icon";
import { ReconciliationPanel, ReturnsPanel } from "./OperationsPanels";
import { OrderLines, OrderMetadata } from "./Orders";
import PortalShell, { PortalKpis } from "./PortalShell";
import { useResource } from "./useResource";

const bookstoreRoles = ["staff", "admin"];
const navItems = [
  { id: "overview", label: "Tổng quan vận hành", icon: "layers" },
  { id: "orders", label: "Nhận & xử lý đơn hàng", icon: "box" },
  { id: "reconciliation", label: "Đối soát thanh toán", icon: "bag" },
  { id: "returns", label: "Yêu cầu hoàn trả", icon: "refresh" },
  { id: "books", label: "Quản lý sách & kho", icon: "book" },
];

const orderFilters = [
  ["ALL", "Tất cả"],
  ["CONFIRMED", "Chờ giao"],
  ["SHIPPED", "Đang giao"],
  ["DELIVERED", "Đã giao"],
  ["COMPLETED", "Đã nhận hàng"],
  ["FAILED", "Hết hàng / Lỗi"],
];

const failedStatuses = new Set(["OUT_OF_STOCK", "PAYMENT_FAILED", "EXPIRED"]);
const orderDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function LoadError({ resource }) {
  if (!resource.error) return null;
  return (
    <p role="alert" className="alert">
      {resource.error.message}{" "}
      <button type="button" onClick={resource.reload}>Thử lại</button>
    </p>
  );
}

function OperationsOverview({ orders, catalog }) {
  const count = (orderStatus) => orders.data?.filter((order) => order.status === orderStatus).length;
  return (
    <section className="portal-section portal-overview" aria-label="Tổng quan vận hành">
      <LoadError resource={orders} />
      <LoadError resource={catalog} />
      {(orders.loading || catalog.loading) && <p className="loading-state" role="status">Đang tải số liệu vận hành…</p>}
      <PortalKpis
        label="Chỉ số vận hành"
        items={[
          { label: "Đơn chờ giao", value: count("CONFIRMED"), icon: "box" },
          { label: "Đang giao", value: count("SHIPPED"), icon: "send" },
          { label: "Đã giao", value: count("DELIVERED"), icon: "check" },
          { label: "Tổng đầu sách đang bán", value: catalog.data?.length, icon: "book" },
        ]}
      />
    </section>
  );
}

function OrderManagement({ orders, orderFilter, onFilterChange }) {
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const orderList = orders.data ?? [];
  const filteredOrders = orderList.filter((order) => {
    if (orderFilter === "ALL") return true;
    if (orderFilter === "FAILED") return failedStatuses.has(order.status);
    return order.status === orderFilter;
  });

  async function advanceOrder(order) {
    if (busy || orders.loading) return;
    const nextStatus = order.status === "CONFIRMED" ? "SHIPPED" : "DELIVERED";
    setBusy(true);
    setMsg("");
    setError("");
    try {
      await api(`orders/admin/${encodeURIComponent(order.id)}`, "PATCH", { status: nextStatus });
      orders.reload();
      setMsg(
        nextStatus === "SHIPPED"
          ? `Đã xác nhận đơn #${order.id} và bắt đầu giao hàng.`
          : `Đã đánh dấu đơn #${order.id} là Đã giao.`,
      );
    } catch (failure) {
      if (failure.status === 409) orders.reload();
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="portal-section portal-orders" aria-label="Nhận & xử lý đơn hàng">
      {msg && <p className="success-note" role="status"><Icon name="check" size={18} /> {msg}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="portal-toolbar order-filter-bar panel">
        <label className="portal-order-filter">
          Trạng thái đơn hàng
          <select value={orderFilter} onChange={(event) => onFilterChange(event.target.value)}>
            {orderFilters.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <button type="button" className="portal-refresh-btn" onClick={orders.reload} disabled={orders.loading || busy}>
          <Icon name="refresh" size={17} /> Làm mới
        </button>
      </div>
      {orders.loading && !orders.data && (
        <p role="status" className="loading-state">Đang tải đơn hàng…</p>
      )}
      <LoadError resource={orders} />
      {!orders.loading && !orders.error && filteredOrders.length === 0 && (
        <div className="panel empty-state">
          <span className="surface-icon"><Icon name="box" size={24} /></span>
          <p>{orderList.length ? "Không có đơn hàng nào khớp bộ lọc trạng thái." : "Chưa có đơn hàng."}</p>
          {!!orderList.length && <button onClick={() => onFilterChange("ALL")}>Xem tất cả đơn hàng</button>}
        </div>
      )}
      <div className="portal-order-list" style={{ marginTop: 14 }}>
        {filteredOrders.map((order) => (
          <article className="portal-panel panel order-card" key={order.id}>
            <div className="heading order-card-head">
              <div>
                <h2 className="order-id">Mã đơn #{order.id}</h2>
                {order.created && (
                  <time dateTime={order.created}>{orderDate.format(new Date(order.created))}</time>
                )}
              </div>
              <span className="order-status" data-status={order.status}>
                <span aria-hidden="true" /> {status[order.status] ?? order.status}
              </span>
            </div>
            <OrderMetadata order={order} />
            <OrderLines items={order.items ?? []} />
            <div className="heading order-footer">
              <span>Tổng đơn hàng <strong>{money(order.total)}</strong></span>
              {["CONFIRMED", "SHIPPED"].includes(order.status) && (
                <button
                  type="button"
                  className="primary"
                  disabled={busy || orders.loading}
                  onClick={() => advanceOrder(order)}
                >
                  {order.status === "CONFIRMED" ? "Xác nhận & Bắt đầu giao" : "Đánh dấu đã giao"}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function Bookstore({ catalog, user, onAuthSuccess, onLogout, onGoStorefront }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [orderFilter, setOrderFilter] = useState("ALL");
  const authorized = bookstoreRoles.includes(user?.role);
  const orders = useResource(authorized ? "orders/admin" : null, 0, user?.id);

  return (
    <PortalShell
      theme="bookstore"
      brandTitle="Trang Nhà sách"
      brandSubtitle="Vận hành Nhà sách Conan"
      user={user}
      allowedRoles={bookstoreRoles}
      onAuthSuccess={onAuthSuccess}
      onLogout={onLogout}
      onGoStorefront={onGoStorefront}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === "overview" && <OperationsOverview orders={orders} catalog={catalog} />}
      {activeTab === "orders" && (
        <OrderManagement
          key={user?.id}
          orders={orders}
          orderFilter={orderFilter}
          onFilterChange={setOrderFilter}
        />
      )}
      {activeTab === "reconciliation" && (
        <section className="portal-section" aria-label="Đối soát thanh toán">
          <ReconciliationPanel key={user?.id} isAdmin={user?.role === "admin"} />
        </section>
      )}
      {activeTab === "returns" && (
        <section className="portal-section" aria-label="Yêu cầu hoàn trả">
          <ReturnsPanel key={user?.id} />
        </section>
      )}
      {activeTab === "books" && (
        <section className="portal-section portal-books" aria-label="Quản lý sách & kho">
          <BookManager key={user?.id} catalog={catalog} allowArchive={true} />
        </section>
      )}
    </PortalShell>
  );
}
