import React, { createContext, lazy, Suspense, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import BookManager from "./BookManager";
import Icon from "./Icon";
import { ReconciliationPanel, ReturnsPanel } from "./OperationsPanels";
import PortalShell, { PortalKpis } from "./PortalShell";
import { ConfirmDialog, PortalPagination, PortalRouteProvider, SubpageHeader, pageRows, usePortalRoute } from "./PortalCommon";
import { foldVietnamese, formatNumber, labelFor } from "./portalLabels";
import { useResource } from "./useResource";

const Accounts = lazy(() => import("./AdminAccounts"));
const Genres = lazy(() => import("./AdminGenres"));
const Offers = lazy(() => import("./AdminOffers"));
const Assistant = lazy(() => import("./AdminAI"));
const StockLogs = lazy(() => import("./AdminStockLogs"));

const navItems = [
  { group: "Tổng quan", id: "overview", label: "Tổng quan hệ thống", icon: "layers" },
  { group: "Sách và kho", id: "books", label: "Bộ truyện và kho", icon: "book" },
  { group: "Sách và kho", id: "genres", label: "Thể loại truyện", icon: "tag" },
  { group: "Sách và kho", id: "stock-logs", label: "Nhật ký kho", icon: "box" },
  { group: "Ưu đãi", id: "promotions", label: "Chiến dịch khuyến mãi", icon: "megaphone" },
  { group: "Ưu đãi", id: "vouchers", label: "Mã giảm giá", icon: "ticket" },
  { group: "Thanh toán và trả hàng", id: "reconciliation", label: "Đối soát thanh toán", icon: "receipt" },
  { group: "Thanh toán và trả hàng", id: "returns", label: "Yêu cầu trả hàng", icon: "returnBox" },
  { group: "Phân tích và trợ lý", id: "business-ai", label: "Tra cứu kinh doanh", icon: "chart" },
  { group: "Phân tích và trợ lý", id: "ai", label: "Tài liệu và cài đặt AI", icon: "spark" },
  { group: "Hệ thống", id: "accounts", label: "Tài khoản", icon: "user" },
];

const AdminContext = createContext(null);

export function ResourceState({ resource, label = "dữ liệu" }) {
  if (resource.loading) return <p role="status">Đang tải {label}…</p>;
  if (!resource.error) return null;
  return <div role="alert" className="alert">Chưa cập nhật được {label}. {resource.error.message}{" "}
    <button type="button" onClick={resource.reload}>Thử lại</button>
  </div>;
}

export function CopyValue({ value, label }) {
  const [result, setResult] = useState("");
  if (!value) return "—";
  return <span className="admin-copy">{value}
    <button type="button" aria-label={label} title={label} onClick={async () => {
      try {
        await navigator.clipboard.writeText(String(value));
        setResult("Đã sao chép");
      } catch {
        setResult("Hãy chọn và sao chép thủ công.");
      }
    }}><Icon name="copy" size={16} /></button>
    {result && <small role="status">{result}</small>}
  </span>;
}

export function Details({ fields }) {
  return <dl className="portal-detail-grid">
    {Object.entries(fields).map(([label, value]) => <div key={label}>
      <dt>{label}</dt><dd>{value ?? "—"}</dd>
    </div>)}
  </dl>;
}

export function ChildHeader({ title, description, primary }) {
  const { back, view } = usePortalRoute();
  const { busy } = useContext(AdminContext);
  const nested = ["edit", "reset", "edit-status", "distribute"].includes(view);
  return <SubpageHeader title={title} description={description} primary={primary}
    onBack={busy ? undefined : () => back()} backLabel={nested ? "Quay lại chi tiết" : "Quay lại danh sách"} />;
}

export function Options({ domain, values }) {
  return values.map(value => <option key={value} value={value}>{labelFor(domain, value, value)}</option>);
}

export function AdminList({ title, description, create, secondary, resource, list, search, filters = [],
  rows, columns, edit, empty = "Chưa có dữ liệu." }) {
  const { go } = usePortalRoute();
  const pager = pageRows(rows, list.page, list.pageSize);
  const body = useRef(null);
  const tableId = useId();
  const restore = useRef(list.lastRowId);
  useEffect(() => {
    if (resource.loading || resource.error) return;
    if (pager.page !== list.page) list.update({ page: pager.page });
    if (restore.current != null) {
      const buttons = [...body.current.querySelectorAll("[data-id]")];
      (buttons.find(btn => btn.dataset.id === String(restore.current)) || buttons[0])?.focus();
      restore.current = null;
    }
  }, [resource.loading, resource.error, pager.page, list]);
  const open = (row, view) => {
    list.rememberRow(row.id);
    go({ view, id: row.id });
  };
  return <>
    <SubpageHeader title={title} description={description} secondary={secondary}
      primary={create && { label: create, icon: "plus", onClick: () => go({ view: "create" }) }} />
    <div className="portal-card admin-list" ref={body}>
      <div className="portal-filter-bar">
        <label>{search}<input type="search" value={list.query} onChange={e => list.update({ query: e.target.value })} /></label>
        {filters.map(([key, label, domain, values]) => {
          const props = { value: list.filters[key] || "", onChange: e => list.update({ filters: { [key]: e.target.value } }) };
          return <label key={key}>{label}{domain === "date" ? <input type="date" {...props} /> :
            <select {...props}><option value="">Tất cả</option><Options domain={domain} values={values} /></select>}</label>;
        })}
        <button onClick={list.reset}>Xóa bộ lọc</button>
        <button disabled={resource.loading} onClick={resource.reload}><Icon name="refresh" size={16} />Làm mới</button>
      </div>
      <ResourceState resource={resource} />
      {!resource.loading && !resource.error && (pager.total ? <>
        <div className="portal-table-wrap">
          <table className="portal-table admin-table">
            <caption className="admin-caption">{title}</caption>
            <thead><tr>{Object.keys(columns).map(key => <th key={key} scope="col">{key}</th>)}<th scope="col">Thao tác</th></tr></thead>
            <tbody>{pager.rows.map((row, index) => <tr key={row.id}>
              {Object.entries(columns).map(([key, cell], column) => <td key={key} id={column === 0 ? tableId + index : undefined} data-label={key}><div>{cell(row)}</div></td>)}
              <td data-label="Thao tác"><div className="admin-actions">
                <button aria-describedby={tableId + index} data-id={row.id} onClick={() => open(row, "detail")}>Xem chi tiết</button>
                {edit && <button aria-describedby={tableId + index} onClick={() => open(row, "edit")}>Chỉnh sửa</button>}
              </div></td>
            </tr>)}</tbody>
          </table>
        </div>
        <PortalPagination {...pager} label={"Phân trang " + title.toLowerCase()}
          onPageChange={page => list.update({ page })} onPageSizeChange={pageSize => list.update({ pageSize })} />
      </> : <p className="empty-hint">{resource.data?.length ? "Không tìm thấy kết quả phù hợp." : empty}</p>)}
    </div>
  </>;
}

export function matches(query, ...values) {
  return foldVietnamese(values.join(" ")).includes(foldVietnamese(query));
}

// Keep writes scoped to the current screen. A read-back failure must never repeat a write.
export function useAdminAction() {
  const { go, tab, view, id } = usePortalRoute();
  const { busy, setBusy, setNotice } = useContext(AdminContext);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function run(write) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { message, target, reload } = await write();
      if (!mounted.current || !/^\/quan-tri(?:\/|$)/.test(window.location.pathname)) return;
      reload?.();
      const end = target || { view, id };
      setNotice({ message, tab, view: end.view, id: String(end.id ?? "") });
      if (target) go(target, { replace: true, force: true });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  const feedback = <>
    {error && <p role="alert" className="alert">{error.message}</p>}
    {confirm && <ConfirmDialog open {...confirm} busy={busy} onCancel={() => setConfirm(null)}
      onConfirm={() => run(confirm.write)} />}
  </>;
  return { busy, error, feedback, run, ask: setConfirm, clearError: () => setError(null) };
}

export function AdminForm({ title, description, submit, save, review, children, disabled, conflict }) {
  const { setDirty } = usePortalRoute();
  const form = useRef(null);
  const action = useAdminAction();
  useEffect(() => {
    if (action.error) form.current?.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
  }, [action.error]);
  function onSubmit(event) {
    event.preventDefault();
    if (disabled || action.busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const write = () => save(fields);
    if (review) action.ask({ ...review(fields), write });
    else action.run(write);
  }
  return <>
    <ChildHeader title={title} description={description} />
    <form ref={form} className="portal-card admin-form" onSubmit={onSubmit} onChange={() => {
      setDirty(true);
      action.clearError();
    }}>
      <fieldset disabled={action.busy}>{children}</fieldset>
      {action.feedback}
      {action.error?.status === 409 && conflict}
      <button className="primary" type="submit" disabled={disabled || action.busy}>{action.busy ? "Đang lưu…" : submit}</button>
    </form>
  </>;
}

function Overview({ catalog }) {
  const { go, userId } = usePortalRoute();
  const users = useResource("admin/users", 0, userId);
  const settings = useResource("assistant/settings", 0, userId);
  const stats = [
    { label: "Tổng số tài khoản", value: formatNumber(users.data?.length), icon: "user" },
    ...["admin", "staff", "customer"].map(role => ({
      label: labelFor("role", role), value: formatNumber(users.data?.filter(item => item.role === role).length), icon: "user",
    })),
    { label: "Bộ truyện trong danh mục", value: formatNumber(catalog.data?.length), icon: "book" },
    { label: "Trợ lý AI", value: settings.data == null ? "—" : settings.data.enabled ? "Đã bật" : "Đã tắt", icon: "spark" },
  ];
  return <>
    <SubpageHeader title="Tổng quan hệ thống" />
    <ResourceState resource={users} label="tài khoản" />
    <ResourceState resource={settings} label="cài đặt trợ lý" />
    <ResourceState resource={catalog} label="danh mục sách" />
    <PortalKpis label="Số liệu hệ thống" items={stats} />
    <section className="portal-card admin-shortcuts">
      <h2>Thao tác nhanh</h2>
      <div className="admin-actions">
        {[["books", "Thêm bộ truyện"], ["genres", "Thêm thể loại"], ["accounts", "Tạo tài khoản"], ["promotions", "Tạo chiến dịch khuyến mãi"],
          ["vouchers", "Tạo mã giảm giá"], ["ai", "Thêm tài liệu AI"]].map(([tab, label]) =>
          <button key={tab} onClick={() => go({ tab, view: "create" })}>
            <Icon name={navItems.find(item => item.id === tab).icon} size={18} />{label}
          </button>)}
      </div>
    </section>
  </>;
}

function AdminWorkspace({ catalog, user, onAuthSuccess, onLogout }) {
  const { tab, view, id, go, dirty } = usePortalRoute();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  // The shared provider handles in-app navigation. Intercept browser history before
  // its popstate handler resets a pending Admin draft.
  const guard = useRef(null);
  useLayoutEffect(() => {
    guard.current = dirty || busy ? { busy, go, url: window.location.href, state: window.history.state } : null;
  }, [busy, dirty, go]);
  useLayoutEffect(() => {
    function protectDraft(event) {
      if (!guard.current) return;
      const { go, busy, state, url } = guard.current;
      if (!/^\/quan-tri(?:\/|$)/.test(window.location.pathname)) return;
      const destination = new URLSearchParams(window.location.search);
      event.stopImmediatePropagation();
      window.history.pushState(state, "", url);
      if (!busy) go({ tab: destination.get("tab") || "overview", view: destination.get("view"),
        id: destination.get("id"), variant: destination.get("variant") }, { replace: true });
    }
    window.addEventListener("popstate", protectDraft, true);
    return () => window.removeEventListener("popstate", protectDraft, true);
  }, []);
  const currentNotice = notice?.tab === tab && notice.view === view && notice.id === id;
  useEffect(() => { if (!currentNotice) setNotice(null); }, [currentNotice]);
  return <PortalShell theme="admin" brandTitle="Quản trị Nhà sách Conan" brandSubtitle="Dành cho quản trị viên"
    user={user} allowedRoles={["admin"]} onAuthSuccess={onAuthSuccess} onLogout={onLogout}
    navItems={navItems} navigationBusy={busy} activeTab={tab} onTabChange={next => !busy && go({ tab: next })}>
    <AdminContext.Provider value={{ busy, setBusy, setNotice }}>
      {currentNotice && <p role="status" className="success-note">{notice.message}</p>}
      <Suspense fallback={<p role="status">Đang tải…</p>}>
        {tab === "overview" && <Overview catalog={catalog} />}
        {tab === "books" && <BookManager catalog={catalog} allowArchive />}
        {tab === "genres" && <Genres catalog={catalog} />}
        {tab === "reconciliation" && <ReconciliationPanel isAdmin onUpdated={catalog.reload} />}
        {tab === "returns" && <ReturnsPanel onUpdated={catalog.reload} />}
        {tab === "accounts" && <Accounts user={user} updateIdentity={onAuthSuccess} />}
        {tab === "stock-logs" && <StockLogs catalog={catalog} />}
        {["promotions", "vouchers"].includes(tab) && <Offers key={tab} catalog={catalog} />}
        {["ai", "business-ai"].includes(tab) && <Assistant key={tab} catalog={catalog} />}
      </Suspense>
    </AdminContext.Provider>
  </PortalShell>;
}

export default function Admin(props) {
  const adminId = props.user?.role === "admin" ? props.user.id : null;
  return <PortalRouteProvider key={adminId} surface="admin" userId={adminId}
    allowedTabs={navItems.map(item => item.id)} rootPath="/quan-tri">
    <AdminWorkspace {...props} />
  </PortalRouteProvider>;
}

export function RecordView({ resource, children }) {
  const { view, id, go, tab } = usePortalRoute();
  const row = resource.data?.find(item => String(item.id) === id);
  if (view === "create") return children(null);
  if (resource.loading || resource.error || !row) return <>
    <SubpageHeader title={navItems.find(item => item.id === tab).label} onBack={() => go({ tab })} />
    <ResourceState resource={resource} />
    {!resource.loading && !resource.error && <p role="alert">Không tìm thấy bản ghi. <button onClick={resource.reload}>Tải lại</button></p>}
  </>;
  return <React.Fragment key={view + ":" + id}>{children(row)}</React.Fragment>;
}
