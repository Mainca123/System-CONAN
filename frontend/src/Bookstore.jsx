import React, { useEffect, useState } from "react";
import BookManager from "./BookManager";
import Icon from "./Icon";
import { ReconciliationPanel, ResourceNotice, ReturnsPanel } from "./OperationsPanels";
import OrderManagement from "./OrderManagement";
import { PortalRouteProvider, SubpageHeader, usePortalList, usePortalRoute } from "./PortalCommon";
import { formatNumber, formatPortalDate } from "./portalLabels";
import PortalShell from "./PortalShell";
import { useResource } from "./useResource";

const bookstoreRoles = ["staff", "admin"];

function OperationsOverview({ orders, catalog, updatedAt, refresh }) {
  const { go } = usePortalRoute();
  const books = usePortalList("books", { pageSize: 10 });
  const queue = usePortalList("orders", { pageSize: 10 });
  const count = status => orders.data?.filter(order => order.status === status).length;
  const items = [
    ["Đơn chờ gửi hàng", "box", count("CONFIRMED"), "CONFIRMED"],
    ["Đang giao", "send", count("SHIPPED"), "SHIPPED"],
    ["Đã giao", "check", count("DELIVERED"), "DELIVERED"],
    ["Bộ truyện còn hàng", "book", catalog.data?.filter(book => book.price != null && book.available > 0).length],
  ];
  function open(status) {
    if (status) queue.update({ query: "", filters: { status, method: "" }, lastRowId: null });
    else books.update({ query: "", filters: { genre: "", availability: "Đang bán" }, lastRowId: null });
    go({ tab: status ? "orders" : "books" });
  }
  return <section className="ops">
    <SubpageHeader title="Tổng quan vận hành" description={updatedAt && "Cập nhật lần cuối " + formatPortalDate(updatedAt)}
      secondary={<button type="button" onClick={refresh} disabled={orders.loading || catalog.loading}>
        <Icon name="refresh" size={17} /> Làm mới số liệu
      </button>} />
    <ResourceNotice resource={orders} />
    <ResourceNotice resource={catalog} />
    <div className="ops-kpis">
      {items.map(([label, icon, value, status]) =>
        <button type="button" key={label} onClick={() => open(status)} className="panel">
          <span className="surface-icon"><Icon name={icon} /></span>
          <span>{label}</span><strong>{formatNumber(value)}</strong><Icon name="arrow" />
        </button>)}
    </div>
  </section>;
}

function Workspace({ catalog, orders, user, navItems, onAuthSuccess, onLogout }) {
  const { tab, go } = usePortalRoute();
  const [updatedAt, setUpdatedAt] = useState(null);
  useEffect(() => {
    if (orders.data && catalog.data && !orders.error && !catalog.error) setUpdatedAt(new Date());
  }, [orders.data, catalog.data, orders.error, catalog.error]);
  function refresh() {
    orders.reload();
    catalog.reload();
  }
  return <PortalShell theme="bookstore" brandTitle="Trang Nhà sách" brandSubtitle="Vận hành Nhà sách Conan"
    user={user} allowedRoles={bookstoreRoles} onAuthSuccess={onAuthSuccess} onLogout={onLogout}
    navItems={navItems} activeTab={tab} onTabChange={next => go({ tab: next })}>
    {tab === "overview" && <OperationsOverview orders={orders} catalog={catalog} updatedAt={updatedAt} refresh={refresh} />}
    {tab === "orders" && <OrderManagement orders={orders} onUpdated={catalog.reload} />}
    {tab === "reconciliation" && <ReconciliationPanel isAdmin={user?.role === "admin"} onUpdated={refresh} />}
    {tab === "returns" && <ReturnsPanel onUpdated={refresh} />}
    {tab === "books" && <BookManager catalog={catalog} allowArchive />}
  </PortalShell>;
}

export default function Bookstore({ catalog, user, onAuthSuccess, onLogout }) {
  const authorized = bookstoreRoles.includes(user?.role);
  const orders = useResource(authorized ? "orders/admin" : null, 0, user?.id);
  const confirmedCount = orders.error ? undefined : orders.data?.filter(order => order.status === "CONFIRMED").length;
  const navItems = [
    { group: "Tổng quan", id: "overview", label: "Tổng quan vận hành", icon: "layers" },
    { group: "Đơn hàng", id: "orders", label: "Xử lý đơn hàng", icon: "box", badge: confirmedCount },
    { group: "Đơn hàng", id: "returns", label: "Yêu cầu trả hàng", icon: "returnBox" },
    { group: "Thanh toán", id: "reconciliation", label: "Đối soát thanh toán", icon: "receipt" },
    { group: "Sách và kho", id: "books", label: "Bộ truyện và kho", icon: "book" },
  ];
  return <PortalRouteProvider key={user?.id} surface="bookstore" userId={user?.id}
    allowedTabs={navItems.map(i => i.id)} rootPath="/nha-sach">
    <Workspace catalog={catalog} orders={orders} user={user} navItems={navItems}
      onAuthSuccess={onAuthSuccess} onLogout={onLogout} />
  </PortalRouteProvider>;
}
