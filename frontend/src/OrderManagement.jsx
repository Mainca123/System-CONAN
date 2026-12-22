import React, { useState } from "react";
import { api, money } from "./api";
import Icon from "./Icon";
import { OrderLines, OrderMetadata } from "./Orders";
import { SubpageHeader, usePortalList, usePortalRoute } from "./PortalCommon";
import { formatPortalDate, labelFor } from "./portalLabels";
import {
  compareText, Decisions, DetailButton, Facts, Filter, Filters, matches, MissingRecord,
  Records, ResourceNotice, StateLabel,
} from "./OperationsPanels";

const statuses = ["PENDING", "CONFIRMING", "RELEASING", "CONFIRMED", "SHIPPED", "DELIVERED", "COMPLETED",
  "CANCELLED", "OUT_OF_STOCK", "PAYMENT_FAILED", "EXPIRED", "RETURN_REQUESTED", "RETURNED", "REFUNDED"];

function CopyValue({ label, value }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Đã sao chép.");
    } catch {
      setMessage("Hãy chọn mã và sao chép thủ công.");
    }
  }
  return <div className="ops-actions">
    <code>{value}</code>
    <button type="button" aria-label={"Sao chép " + label} onClick={copy}><Icon name="copy" size={16} /></button>
    {message && <small role="status">{message}</small>}
  </div>;
}

function OrderDetail({ order, orders, onUpdated }) {
  const { back } = usePortalRoute();
  const code = order.orderCode || order.id;
  const path = "orders/admin/" + encodeURIComponent(order.id);
  const actions = [];
  if (order.status === "CONFIRMED") actions.push({ key: "SHIPPED", label: "Bắt đầu giao hàng", primary: true,
    effect: "Đơn sẽ chuyển sang đang giao và hàng sẽ được xuất kho.", success: "Đã bắt đầu giao hàng." });
  if (order.status === "SHIPPED") actions.push({ key: "DELIVERED", label: "Xác nhận đã giao hàng", primary: true,
    effect: "Chỉ xác nhận khi hàng đã được giao đến người nhận.", success: "Đã xác nhận giao hàng." });
  if (["PENDING", "CONFIRMED"].includes(order.status)) actions.push({ key: "cancel", label: "Hủy đơn hàng", danger: true,
    effect: "Hàng đang giữ sẽ được giải phóng và lượt dùng mã giảm giá được khôi phục. Nếu đã nhận tiền, hãy kiểm tra khoản cần hoàn.",
    success: "Đã hủy đơn hàng." });
  return <>
    <SubpageHeader title="Chi tiết đơn hàng" onBack={() => back()} />
    <ResourceNotice resource={orders} />
    <article className="panel">
      <div className="ops-actions"><h2>{code}</h2><StateLabel domain="order" value={order.status} /></div>
      <Facts entries={[
        ["Mã đơn hàng", <CopyValue label="mã đơn hàng" value={code} />],
        ["Mã đầy đủ", <CopyValue label="mã đầy đủ" value={order.id} />],
        ["Ngày tạo", formatPortalDate(order.created)],
        ...(order.paymentDeadline ? [["Hạn thanh toán", formatPortalDate(order.paymentDeadline)]] : []),
        ...(order.deliveredAt ? [["Thời gian giao hàng", formatPortalDate(order.deliveredAt)]] : []),
        ...(order.receivedAmount != null ? [["Đã nhận", money(order.receivedAmount)]] : []),
        ...(order.reconciliationState ? [["Đối soát", labelFor("reconciliation", order.reconciliationState)]] : []),
      ]} />
      <OrderMetadata order={order} />
      <h2>Sách trong đơn</h2>
      <OrderLines items={order.items || []} />
      <p className="ops-total">Tổng đơn hàng <strong>{money(order.total)}</strong></p>
      <Decisions resource={orders} actions={actions} subject={`Đơn ${code} · ${money(order.total)}`}
        submit={key => key === "cancel" ? api(path + "/cancel", "POST") : api(path, "PATCH", { status: key })}
        onUpdated={onUpdated} />
    </article>
  </>;
}

export default function OrderManagement({ orders, onUpdated }) {
  const { view, id, back } = usePortalRoute();
  const list = usePortalList("orders", { pageSize: 10 });
  const all = orders.data || [];
  const order = all.find(row => row.id === id);
  const rows = all.filter(r => matches(list.query, r.orderCode, r.id, r.recipient, r.phone)
    && (!list.filters.status || r.status === list.filters.status)
    && (!list.filters.method || r.payment === list.filters.method))
    .sort((a, b) => Date.parse(b.created) - Date.parse(a.created) || compareText(a.id, b.id));
  return <section className="ops">
    {view === "detail" ? order
      ? <OrderDetail key={id} orders={orders} order={order} onUpdated={onUpdated} />
      : <MissingRecord title="Chi tiết đơn hàng" resource={orders} onBack={() => back()} />
    : <>
      <SubpageHeader title="Xử lý đơn hàng" />
      <Filters list={list} resource={orders} search="Tìm theo mã đơn, người nhận hoặc số điện thoại">
        <Filter list={list} field="status" label="Trạng thái đơn hàng" options={statuses} domain="order" />
        <Filter list={list} field="method" label="Phương thức thanh toán" domain="method"
          options={["COD", "ONLINE", ...(all.some(r => r.payment === "BANK_TRANSFER") ? ["BANK_TRANSFER"] : [])]} />
      </Filters>
      <Records list={list} resource={orders} rows={rows} title="Đơn hàng"
        columns={["Mã đơn", "Người nhận", "Số cuốn", "Tổng tiền", "Thanh toán", "Trạng thái", "Thao tác"]}
        cells={r => [<><strong>{r.orderCode || r.id}</strong><small>{formatPortalDate(r.created)}</small></>, r.recipient,
          (r.items || []).reduce((sum, line) => sum + line.qty, 0), money(r.total), labelFor("method", r.payment),
          <StateLabel domain="order" value={r.status} />, <DetailButton list={list} id={r.id} />]} />
    </>}
  </section>;
}
