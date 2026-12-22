import React, { useEffect, useRef, useState } from "react";
import { api, money } from "./api";
import Icon from "./Icon";
import { ConfirmDialog, pageRows, PortalPagination, StatusBadge, SubpageHeader, usePortalList, usePortalRoute } from "./PortalCommon";
import { foldVietnamese, formatPortalDate, labelFor } from "./portalLabels";
import { useResource } from "./useResource";
import "./portalOperations.css";

export const compareText = new Intl.Collator("vi", { numeric: true }).compare;
export function matches(query, ...values) {
  const term = foldVietnamese(query);
  return !term || values.some(value => foldVietnamese(value).includes(term));
}

export function StateLabel({ domain, value }) {
  const tone = ["APPROVED", "PAID", "SETTLED", "MATCHED", "COMPLETED", "REFUNDED", "DELIVERED"].includes(value)
    ? "success" : ["CANCELLED", "FAILED", "EXPIRED", "REJECTED", "PAYMENT_FAILED", "OUT_OF_STOCK"].includes(value)
      ? "danger" : ["PENDING", "NEEDS_REVIEW", "REFUND_PENDING", "OVERPAID", "UNDERPAID"].includes(value)
        ? "warning" : "neutral";
  return <StatusBadge tone={tone}>{labelFor(domain, value)}</StatusBadge>;
}

export function ResourceNotice({ resource }) {
  if (resource.loading) return <p className="loading-state" role="status">Đang tải dữ liệu…</p>;
  if (!resource.error) return null;
  return <div className="alert" role="alert">Chưa cập nhật được dữ liệu. {resource.error.message}
    <button type="button" onClick={resource.reload}>Tải lại số liệu</button>
  </div>;
}

export function MissingRecord({ resource, title, onBack }) {
  return <>
    <SubpageHeader title={title} onBack={onBack} />
    <ResourceNotice resource={resource} />
    {!resource.loading && !resource.error && <div className="panel empty-state">
      <p>Không tìm thấy dữ liệu này.</p><button onClick={resource.reload}>Tải lại số liệu</button>
    </div>}
  </>;
}

export function Filters({ list, resource, search, children }) {
  return <div className="ops-filters panel">
    <label>Tìm kiếm
      <input type="search" placeholder={search} aria-label={search} value={list.query}
        onChange={event => list.update({ query: event.target.value })} />
    </label>
    {children}
    <div className="ops-actions">
      <button type="button" onClick={resource.reload} disabled={resource.loading}><Icon name="refresh" size={16} /> Làm mới</button>
      <button type="button" onClick={list.reset}>Xóa bộ lọc</button>
    </div>
  </div>;
}

export function Filter({ list, field, label, options, domain }) {
  return <label>{label}
    <select value={list.filters[field] || ""} onChange={e => list.update({ filters: { [field]: e.target.value } })}>
      <option value="">Tất cả</option>
      {options.map(option => <option key={option} value={option}>{domain ? labelFor(domain, option) : option}</option>)}
    </select>
  </label>;
}

// Every list filters and sorts before this point. Keep detail selection independent of the current page.
export function Records({ list, resource, rows, title, columns, cells, rowKey = row => row.id }) {
  const page = pageRows(rows, list.page, list.pageSize);
  const table = useRef(null);
  const restore = useRef(list.lastRowId);
  useEffect(() => {
    if (resource.loading || resource.error) return;
    if (list.page !== page.page) list.update({ page: page.page });
    if (restore.current != null && table.current) {
      const targets = [...table.current.tBodies[0].rows];
      const row = targets.find(tr => tr.dataset.id === String(restore.current)) || targets[0];
      row?.querySelector("button")?.focus();
      restore.current = null;
    }
  }, [list, page.page, resource.loading, resource.error]);
  return <>
    <ResourceNotice resource={resource} />
    {!page.total && !resource.loading && !resource.error && <p className="panel empty-hint">Không có kết quả phù hợp.</p>}
    {!!page.total && <div className="ops-results">
      <table className="ops-table" ref={table} aria-label={title}>
        <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{page.rows.map(row => <tr key={rowKey(row)} data-id={rowKey(row)}>
          {cells(row).map((cell, i) => <td key={columns[i]} data-label={columns[i]}>{cell}</td>)}
        </tr>)}</tbody>
      </table>
      <PortalPagination label={"Phân trang " + title.toLocaleLowerCase("vi")} total={page.total}
        page={page.page} pageSize={page.pageSize} disabled={resource.loading}
        onPageChange={next => list.update({ page: next })} onPageSizeChange={pageSize => list.update({ pageSize })} />
    </div>}
  </>;
}

export function DetailButton({ list, id }) {
  const { go } = usePortalRoute();
  return <button type="button" onClick={() => {
    list.rememberRow(id);
    go({ view: "detail", id });
  }}>Xem chi tiết</button>;
}

export function Facts({ entries }) {
  return <dl className="ops-facts">{entries.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value === "" || value == null ? "Chưa có thông tin" : value}</dd></div>
  )}</dl>;
}

export function Decisions({ resource, actions, subject, noteLabel, limit, submit, onUpdated }) {
  const { setDirty } = usePortalRoute();
  const [note, setNote] = useState("");
  const [selected, select] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const blocked = busy || resource.loading || !!resource.error;
  const action = actions.find(a => a.key === selected && !a.disabled);

  async function confirm() {
    if (!action || blocked || (limit && note.length > limit)) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await submit(action.key, note.trim());
      resource.reload();
      onUpdated?.();
      if (active.current) {
        setDirty(false);
        setNote("");
        setMessage(action.success);
      }
    } catch (failure) {
      if ([403, 404, 409].includes(failure.status) || !failure.status) resource.reload();
      setError(failure.status === 409 ? "Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục. " + failure.message : failure.message);
    } finally {
      setBusy(false);
      select(null);
    }
  }

  return <>
    {message && <p role="status" className="success-note">{message}</p>}
    {error && <p role="alert" className="alert">{error}</p>}
    {!!actions.length && <fieldset className="ops-decisions" disabled={blocked}>
      {noteLabel && actions.some(a => !a.disabled) && <label>{noteLabel}
        <textarea maxLength={limit} rows={3} value={note} onChange={event => {
          setNote(event.target.value);
          setDirty(!!event.target.value);
        }} />
      </label>}
      <div className="ops-actions">{actions.map(a =>
        <button type="button" key={a.key} disabled={a.disabled} className={a.danger ? "danger" : a.primary ? "primary" : ""}
          onClick={() => select(a.key)}>{a.label}</button>
      )}</div>
    </fieldset>}
    <ConfirmDialog open={!!action} busy={busy} danger={action?.danger} title={action?.label}
      message={subject} confirmLabel={action?.label} onCancel={() => select(null)} onConfirm={confirm}>
      <p>{action?.effect}</p>
      {note.trim() && <p className="notice">{note.trim()}</p>}
    </ConfirmDialog>
  </>;
}

const pendingStates = new Set(["UNDERPAID", "OVERPAID", "NEEDS_REVIEW", "REFUND_PENDING"]);
const states = [...pendingStates, "NOT_RECEIVED", "SETTLED", "SETTLED_WITH_EXCESS", "MATCHED", "REFUNDED"];
const amount = value => value == null ? "Chưa có thông tin" : money(value);

function difference(item) {
  if (item.receivedAmount == null || item.expectedAmount == null) return "Chưa có thông tin";
  const delta = item.receivedAmount - item.expectedAmount;
  return delta === 0 ? "Đủ số tiền" : (delta > 0 ? "Thừa " : "Thiếu ") + money(Math.abs(delta));
}

function ReturnLink({ orderId }) {
  const { go } = usePortalRoute();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  async function open() {
    setLoading(true);
    setError("");
    try {
      const requests = await api("returns/admin");
      const linked = requests.filter(r => r.orderId === orderId && r.id != null);
      if (linked.length !== 1) throw new Error("Chưa xác định được yêu cầu duy nhất cho đơn này. Hãy kiểm tra lại trước khi ghi nhận hoàn tiền.");
      if (active.current) go({ tab: "returns", view: "detail", id: linked[0].id });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  return <div className="notice">
    <p>Đơn đã được duyệt trả hàng. Chỉ ghi nhận hoàn tiền trong yêu cầu trả hàng tương ứng.</p>
    <button type="button" disabled={loading} onClick={open}>Mở trong Yêu cầu trả hàng</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function PaymentDetail({ item, resource, isAdmin, onUpdated }) {
  const { back } = usePortalRoute();
  const { orderId, orderCode, orderStatus, paymentStatus, reconciliationState: state } = item;
  const returned = orderStatus === "RETURNED";
  const open = ["PENDING", "CONFIRMED"].includes(orderStatus);
  const overpaidStaff = state === "OVERPAID" && !isAdmin;
  const discrepancy = ["UNDERPAID", "OVERPAID", "NEEDS_REVIEW"].includes(state);
  const actions = [];
  const known = orderId && labelFor("order", orderStatus, "") && labelFor("payment", paymentStatus, "") &&
    item.receivedAmount != null && item.expectedAmount != null;
  if (known && !returned && paymentStatus === "REFUND_PENDING") {
    actions.push({ key: "REFUND_OUTSIDE", label: "Xác nhận đã hoàn tiền ngoài hệ thống", primary: true,
      effect: "Chỉ xác nhận sau khi đã kiểm tra chứng từ hoàn tiền. Hệ thống không chuyển tiền.",
      success: "Đã ghi nhận hoàn tiền ngoài hệ thống." });
  } else if (known && discrepancy && !returned && paymentStatus !== "REFUNDED") {
    if (state === "UNDERPAID" && open) actions.push({ key: "WAIT_TOP_UP", label: "Ghi nhận chờ khách chuyển thêm",
      effect: "Ghi chú này không gia hạn thời gian thanh toán.", success: "Đã ghi nhận chờ khách chuyển thêm." });
    actions.push({ key: "ACCEPT", label: "Chấp nhận số tiền đã nhận", disabled: overpaidStaff || !open, primary: true,
      effect: "Khoản tiền sẽ được đánh dấu đã thanh toán dù có chênh lệch. Đơn chờ thanh toán sẽ được xác nhận nếu đủ hàng.",
      success: "Đã chấp nhận số tiền đã nhận." });
    if (open) actions.push({ key: "CANCEL_FOR_REFUND", label: "Hủy đơn và chuyển sang chờ hoàn tiền", danger: true,
      effect: "Hủy đơn, bỏ giữ hàng và khôi phục lượt dùng mã giảm giá. Tiền đã nhận cần được hoàn bên ngoài hệ thống.",
      success: "Đã hủy đơn hàng và cập nhật trạng thái thanh toán." });
  }
  return <>
    <SubpageHeader title="Chi tiết đối soát" onBack={() => back()} />
    <ResourceNotice resource={resource} />
    <section className="panel">
      <h2>{orderCode || orderId}</h2>
      <Facts entries={[
        ["Phải thu", amount(item.expectedAmount)], ["Đã nhận", amount(item.receivedAmount)], ["Chênh lệch", difference(item)],
        ["Mã đơn hàng đầy đủ", orderId], ["Khách hàng", item.owner], ["Mã giao dịch", item.transactionId],
        ["Trạng thái đơn hàng", <StateLabel domain="order" value={orderStatus} />],
        ["Thanh toán", <StateLabel domain="payment" value={paymentStatus} />],
        ["Đối soát", <StateLabel domain="reconciliation" value={state} />],
        ["Phương thức thanh toán", labelFor("method", item.method)], ["Hạn thanh toán", formatPortalDate(item.paymentDeadline)],
        ["Cập nhật lần cuối", formatPortalDate(item.updatedAt)], ["Ghi chú đối soát", item.reconciliationNote],
      ]} />
      {returned ? <ReturnLink orderId={orderId} /> : <>
        {!known && <p className="notice">Thiếu thông tin đơn hàng hoặc thanh toán. Vui lòng kiểm tra lại.</p>}
        {overpaidStaff && <p className="notice">Cần quản trị viên xác nhận khoản thừa</p>}
        {!open && discrepancy && <p className="notice">Không thể chấp nhận khoản chênh lệch ở trạng thái đơn hàng này.</p>}
      </>}
      <Decisions resource={resource} actions={actions} noteLabel="Ghi chú đối soát (tùy chọn, tối đa 300 ký tự)" limit={300}
        subject={`Đơn ${orderCode || orderId} · Đã nhận ${amount(item.receivedAmount)} · ${difference(item)}`}
        submit={(action, note) => api(`payments/admin/${encodeURIComponent(orderId)}/reconcile`, "POST", { action, note: note || undefined })}
        onUpdated={onUpdated} />
    </section>
  </>;
}

export function ReconciliationPanel({ isAdmin = false, onUpdated }) {
  const { view, id, back, userId, surface } = usePortalRoute();
  const resource = useResource("payments/admin/reconciliation", 0, surface + ":" + userId);
  const list = usePortalList("reconciliation", { pageSize: 20 });
  const all = resource.data || [];
  const pending = all.filter(r => pendingStates.has(r.reconciliationState));
  const showAll = !!list.filters.all;
  const rows = (showAll ? all : pending).filter(r => matches(list.query, r.orderCode, r.orderId, r.transactionId)
    && (!list.filters.state || r.reconciliationState === list.filters.state))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || compareText(a.orderId, b.orderId));
  const item = all.find(r => String(r.orderId) === id);
  return <section className="ops">
    {view === "detail" ? item
      ? <PaymentDetail key={id} item={item} resource={resource} isAdmin={isAdmin} onUpdated={onUpdated} />
      : <MissingRecord title="Chi tiết đối soát" resource={resource} onBack={() => back()} />
    : <>
      <SubpageHeader title="Đối soát thanh toán" />
      <div className="ops-actions" role="group" aria-label="Phạm vi đối soát">
        {[[false, "Cần xử lý", pending], [true, "Tất cả", all]].map(([value, label, data]) =>
          <button key={label} aria-pressed={showAll === value}
            onClick={() => list.update({ filters: { all: value, state: "" } })}>{label} ({data.length})</button>)}
      </div>
      <Filters list={list} resource={resource} search="Tìm theo mã đơn, mã đầy đủ hoặc mã giao dịch">
        <Filter list={list} field="state" label="Trạng thái đối soát" domain="reconciliation"
          options={showAll ? states : [...pendingStates]} />
      </Filters>
      <Records list={list} resource={resource} rows={rows} title="Đối soát thanh toán" rowKey={r => r.orderId}
        columns={["Mã đơn", "Trạng thái đơn", "Thanh toán", "Đối soát", "Phải thu", "Đã nhận", "Thao tác"]}
        cells={r => [<strong>{r.orderCode || r.orderId}</strong>, labelFor("order", r.orderStatus), labelFor("payment", r.paymentStatus),
          <StateLabel domain="reconciliation" value={r.reconciliationState} />, amount(r.expectedAmount), amount(r.receivedAmount),
          <DetailButton list={list} id={r.orderId} />]} />
    </>}
  </section>;
}

function ReturnDetail({ item, resource, onUpdated }) {
  const { back } = usePortalRoute();
  const actions = [];
  if (item.status === "PENDING") {
    actions.push({ key: "approve", label: "Duyệt trả hàng", primary: true,
      effect: "Nhập lại hàng nếu đã xuất kho. Khoản đã thanh toán sẽ chuyển sang chờ hoàn tiền.",
      success: "Đã duyệt yêu cầu trả hàng." },
    { key: "reject", label: "Từ chối yêu cầu", danger: true,
      effect: "Đơn hàng sẽ trở về trạng thái trước khi yêu cầu trả hàng. Khách không thể gửi yêu cầu khác cho đơn này.",
      success: "Đã từ chối yêu cầu trả hàng." });
  } else if (item.status === "APPROVED") {
    actions.push({ key: "refund", label: "Xác nhận đã hoàn tiền cho khách", primary: true,
      effect: "Kiểm tra chứng từ trước khi xác nhận. Thao tác này ghi nhận khoản đã hoàn và hoàn tất yêu cầu, không chuyển tiền.",
      success: "Đã ghi nhận hoàn tiền cho khách." });
  }
  return <>
    <SubpageHeader title={"Yêu cầu trả hàng #" + item.id} onBack={() => back()} />
    <ResourceNotice resource={resource} />
    <section className="panel">
      <h2>Thông tin yêu cầu</h2>
      <Facts entries={[
        ["Mã yêu cầu", item.id], ["Mã đơn hàng", item.orderId], ["Khách hàng", item.owner],
        ["Số tiền hoàn", amount(item.refundAmount)], ["Trạng thái", <StateLabel domain="return" value={item.status} />],
        ["Ngày tạo", formatPortalDate(item.createdAt)], ["Cập nhật lần cuối", formatPortalDate(item.updatedAt)],
        ["Lý do trả hàng", item.reason], ["Ghi chú đã lưu", item.adminNote],
      ]} />
      <Decisions actions={actions} resource={resource} noteLabel="Ghi chú nội bộ (tùy chọn, tối đa 500 ký tự)" limit={500}
        subject={`Yêu cầu #${item.id} · Đơn ${item.orderId} · ${amount(item.refundAmount)}`}
        submit={(action, note) => api(`returns/admin/${encodeURIComponent(item.id)}/${action}`, "POST", { adminNote: note || undefined })}
        onUpdated={onUpdated} />
    </section>
  </>;
}

export function ReturnsPanel({ onUpdated }) {
  const { id, view, back, userId, surface } = usePortalRoute();
  const resource = useResource("returns/admin", 0, surface + ":" + userId);
  const list = usePortalList("returns", { pageSize: 10 });
  const all = resource.data || [];
  const rows = all.filter(r => matches(list.query, r.id, r.orderId, r.owner, r.reason)
    && (!list.filters.status || list.filters.status === (r.status === "REFUNDED" ? "COMPLETED" : r.status)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || compareText(a.id, b.id));
  const item = all.find(r => String(r.id) === id);
  return <section className="ops">
    {view === "detail" ? item
      ? <ReturnDetail key={id} item={item} resource={resource} onUpdated={onUpdated} />
      : <MissingRecord title="Chi tiết yêu cầu trả hàng" resource={resource} onBack={() => back()} />
    : <>
      <SubpageHeader title="Yêu cầu trả hàng" />
      <Filters list={list} resource={resource} search="Tìm theo mã yêu cầu, mã đơn, khách hàng hoặc lý do">
        <Filter list={list} field="status" label="Trạng thái trả hàng" domain="return"
          options={["PENDING", "APPROVED", "REJECTED", "COMPLETED"]} />
      </Filters>
      <Records list={list} resource={resource} rows={rows} title="Yêu cầu trả hàng"
        columns={["Yêu cầu", "Mã đơn", "Lý do", "Số tiền hoàn", "Trạng thái", "Thao tác"]}
        cells={r => [<><strong>#{r.id}</strong><small>{formatPortalDate(r.createdAt)}</small></>, r.orderId,
          <span className="ops-excerpt">{r.reason}</span>, amount(r.refundAmount),
          <StateLabel domain="return" value={r.status} />, <DetailButton list={list} id={r.id} />]} />
    </>}
  </section>;
}
