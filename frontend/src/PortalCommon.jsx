import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

const PortalRouteContext = createContext(null);

const ALLOWED_VIEWS = {
  overview: new Set(["overview"]),
  accounts: new Set(["list", "create", "detail", "edit", "reset"]),
  books: new Set(["list", "create", "detail", "edit", "volumes", "add-volume", "adjust"]),
  genres: new Set(["list", "create", "detail", "edit"]),
  "stock-logs": new Set(["list", "detail"]),
  promotions: new Set(["list", "create", "detail", "edit"]),
  vouchers: new Set(["list", "create", "detail", "edit-status", "distribute"]),
  reconciliation: new Set(["list", "detail"]),
  returns: new Set(["list", "detail"]),
  "business-ai": new Set(["query"]),
  ai: new Set(["documents", "detail", "create", "edit", "settings"]),
  orders: new Set(["list", "detail"]),
};

function defaultViewFor(tab) {
  if (tab === "overview") return "overview";
  if (tab === "ai") return "documents";
  if (tab === "business-ai") return "query";
  return "list";
}

function parentRouteFor(route) {
  const { tab, view, id } = route;
  if (tab === "books") {
    if (view === "add-volume" || view === "adjust") return { tab, view: "volumes", id };
    if (view === "edit" && id) return { tab, view: "detail", id };
    if (view !== "list") return { tab, view: "list" };
  }
  if (tab === "accounts") {
    if ((view === "edit" || view === "reset") && id) return { tab, view: "detail", id };
    if (view !== "list") return { tab, view: "list" };
  }
  if (tab === "promotions" || tab === "genres") {
    if (view === "edit" && id) return { tab, view: "detail", id };
    if (view !== "list") return { tab, view: "list" };
  }
  if (tab === "vouchers") {
    if ((view === "edit-status" || view === "distribute") && id) return { tab, view: "detail", id };
    if (view !== "list") return { tab, view: "list" };
  }
  if (tab === "ai") {
    if (view === "edit" && id) return { tab, view: "detail", id };
    if (view !== "documents") return { tab, view: "documents" };
  }
  if (view !== defaultViewFor(tab)) return { tab, view: defaultViewFor(tab) };
  return { tab: "overview", view: "overview" };
}

function normalizeRoute(raw, allowedTabs) {
  const tab = allowedTabs.includes(raw?.tab) ? raw.tab : allowedTabs[0] || "overview";
  const validViews = ALLOWED_VIEWS[tab] || new Set(["list"]);
  const def = defaultViewFor(tab);
  let view = validViews.has(raw?.view) ? raw.view : def;
  const id = raw?.id ? String(raw.id) : "";
  const variant = raw?.variant ? String(raw.variant) : "";
  const needsId = ["detail", "edit", "reset", "volumes", "add-volume", "adjust", "edit-status", "distribute"].includes(view);
  if (needsId && !id) view = def;
  if (view === "adjust" && !variant) view = id ? "volumes" : def;
  return { tab, view, id, variant };
}

function readSearchRoute(allowedTabs) {
  const params = new URLSearchParams(window.location.search);
  return normalizeRoute(
    {
      tab: params.get("tab"),
      view: params.get("view"),
      id: params.get("id"),
      variant: params.get("variant"),
    },
    allowedTabs,
  );
}

function buildPortalUrl(rootPath, route) {
  const params = new URLSearchParams();
  if (route.tab && route.tab !== "overview") params.set("tab", route.tab);
  if (route.view && route.view !== defaultViewFor(route.tab)) params.set("view", route.view);
  if (route.id) params.set("id", route.id);
  if (route.variant) params.set("variant", route.variant);
  const qs = params.toString();
  return qs ? `${rootPath}?${qs}` : rootPath;
}

export function PortalRouteProvider({ surface, userId, allowedTabs, rootPath, children }) {
  const tabsKey = allowedTabs.join(",");
  const stableTabs = useMemo(() => tabsKey.split(",").filter(Boolean), [tabsKey]);
  const [route, setRoute] = useState(() => readSearchRoute(stableTabs));
  const [dirty, setDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState(null);
  const [listStates, setListStates] = useState({});
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  useEffect(() => {
    setDirty(false);
    setPendingNav(null);
    setListStates({});
    const next = readSearchRoute(stableTabs);
    setRoute(next);
  }, [surface, userId, stableTabs]);

  useEffect(() => {
    function onPopState() {
      const next = readSearchRoute(stableTabs);
      setDirty(false);
      setPendingNav(null);
      setRoute(next);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [stableTabs]);

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const commit = useCallback(
    (target, { replace = false } = {}) => {
      const next = normalizeRoute(target, stableTabs);
      const url = buildPortalUrl(rootPath, next);
      if (replace) {
        window.history.replaceState({ portal: surface, route: next }, "", url);
      } else if (`${window.location.pathname}${window.location.search}` !== url) {
        window.history.pushState({ portal: surface, route: next }, "", url);
      }
      setDirty(false);
      setPendingNav(null);
      setRoute(next);
      window.scrollTo(0, 0);
    },
    [rootPath, stableTabs, surface],
  );

  const go = useCallback(
    (target, options = {}) => {
      const next = normalizeRoute({ ...target, tab: target.tab ?? route.tab }, stableTabs);
      const same =
        next.tab === route.tab &&
        next.view === route.view &&
        next.id === route.id &&
        next.variant === route.variant;
      if (same) return;
      if (dirtyRef.current && !options.force) {
        setPendingNav({ target: next, options });
        return;
      }
      commit(next, options);
    },
    [commit, route, stableTabs],
  );

  const back = useCallback(
    (fallbackTarget) => {
      const parent = fallbackTarget ? normalizeRoute({ ...fallbackTarget, tab: fallbackTarget.tab ?? route.tab }, stableTabs) : parentRouteFor(route);
      go(parent);
    },
    [go, route, stableTabs],
  );

  const updateListState = useCallback((key, updater) => {
    setListStates((prev) => ({
      ...prev,
      [key]: typeof updater === "function" ? updater(prev[key]) : updater,
    }));
  }, []);

  const value = useMemo(
    () => ({
      surface,
      userId,
      tab: route.tab,
      view: route.view,
      id: route.id,
      variant: route.variant,
      dirty,
      setDirty,
      go,
      back,
      listStates,
      updateListState,
    }),
    [surface, userId, route, dirty, go, back, listStates, updateListState],
  );

  return (
    <PortalRouteContext.Provider value={value}>
      {children}
      {pendingNav && (
        <ConfirmDialog
          open
          title="Rời khỏi biểu mẫu đang chỉnh sửa?"
          message="Bạn có thay đổi chưa được lưu. Nếu chuyển trang ngay bây giờ, các chỉnh sửa chưa lưu sẽ bị bỏ."
          confirmLabel="Bỏ thay đổi"
          cancelLabel="Tiếp tục chỉnh sửa"
          danger
          onCancel={() => setPendingNav(null)}
          onConfirm={() => commit(pendingNav.target, { ...pendingNav.options, force: true })}
        />
      )}
    </PortalRouteContext.Provider>
  );
}

export function usePortalRoute() {
  const ctx = useContext(PortalRouteContext);
  if (!ctx) throw new Error("usePortalRoute must be used within PortalRouteProvider");
  return ctx;
}

export function usePortalList(key, defaults = {}) {
  const { surface, userId, listStates, updateListState } = usePortalRoute();
  const fullKey = `${surface}:${userId || "anon"}:${key}`;
  const base = useMemo(
    () => ({
      query: "",
      filters: {},
      sort: "default",
      page: 1,
      pageSize: 10,
      lastRowId: null,
      ...defaults,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fullKey],
  );
  const state = listStates[fullKey] || base;

  const update = useCallback(
    (patch) => {
      updateListState(fullKey, (prev) => {
        const current = prev || base;
        const next = { ...current, ...patch };
        if (patch.filters) next.filters = { ...current.filters, ...patch.filters };
        const filterChanged =
          patch.query !== undefined ||
          patch.filters !== undefined ||
          patch.sort !== undefined ||
          patch.pageSize !== undefined;
        if (filterChanged && patch.page === undefined) {
          next.page = 1;
        }
        return next;
      });
    },
    [base, fullKey, updateListState],
  );

  const reset = useCallback(() => {
    updateListState(fullKey, { ...base, page: 1 });
  }, [base, fullKey, updateListState]);

  const rememberRow = useCallback(
    (rowId) => {
      updateListState(fullKey, (prev) => ({ ...(prev || base), lastRowId: rowId }));
    },
    [base, fullKey, updateListState],
  );

  return { ...state, update, reset, rememberRow };
}

export function pageRows(rows, requestedPage = 1, requestedSize = 10) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const pageSize = [10, 20, 50].includes(Number(requestedSize)) ? Number(requestedSize) : 10;
  const total = safeRows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const parsed = Number.parseInt(String(requestedPage), 10);
  const page = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), pageCount) : 1;
  const start = (page - 1) * pageSize;
  const visible = safeRows.slice(start, start + pageSize);
  const from = total ? start + 1 : 0;
  const to = Math.min(start + pageSize, total);
  return { rows: visible, page, pageSize, pageCount, from, to, total };
}

export function SubpageHeader({
  crumbs = [],
  title,
  description,
  onBack,
  backLabel = "Quay lại danh sách",
  primary,
  secondary,
  headingRef,
}) {
  const internalRef = useRef(null);
  const ref = headingRef || internalRef;

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [title, ref]);

  return (
    <header className="portal-subpage-header">
      <div className="portal-subpage-main">
        {(onBack || crumbs.length > 0) && (
          <div className="portal-subpage-nav">
            {onBack && (
              <button type="button" className="portal-back-btn" onClick={onBack}>
                <Icon name="back" size={16} />
                <span>{backLabel}</span>
              </button>
            )}
            {crumbs.length > 0 && (
              <nav className="portal-breadcrumbs" aria-label="Đường dẫn trang">
                {crumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    {idx > 0 && <span className="portal-crumb-sep" aria-hidden="true">/</span>}
                    {crumb.onSelect ? (
                      <button type="button" className="portal-crumb-btn" onClick={crumb.onSelect}>
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="portal-crumb-current">{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
          </div>
        )}
        <h1 ref={ref} tabIndex={-1} className="portal-subpage-title">
          {title}
        </h1>
        {description && <p className="portal-subpage-desc">{description}</p>}
      </div>
      {(primary || secondary) && (
        <div className="portal-subpage-actions">
          {secondary}
          {primary && (
            <button
              type={primary.form ? "submit" : "button"}
              form={primary.form}
              className="primary"
              disabled={primary.disabled}
              onClick={primary.onClick}
            >
              {primary.icon && <Icon name={primary.icon} size={17} />}
              <span>{primary.label}</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}

function buildPageNumbers(page, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const items = [1];
  const left = Math.max(2, page - 1);
  const right = Math.min(pageCount - 1, page + 1);
  if (left > 2) items.push("…");
  for (let p = left; p <= right; p += 1) items.push(p);
  if (right < pageCount - 1) items.push("…");
  items.push(pageCount);
  return items;
}

export function PortalPagination({
  label = "Phân trang danh sách",
  total,
  page,
  pageSize,
  sizes = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
  disabled = false,
}) {
  if (!total) return null;
  const { page: safePage, pageCount, from, to } = pageRows(Array(total), page, pageSize);
  const pages = buildPageNumbers(safePage, pageCount);

  return (
    <nav className="portal-pagination" aria-label={label}>
      <p className="portal-pagination-summary" aria-live="polite">
        Hiển thị <strong>{from}–{to}</strong> trong <strong>{total}</strong> kết quả
      </p>
      <div className="portal-pagination-controls">
        {onPageSizeChange && (
          <label className="portal-pagesize-label">
            <span>Số dòng mỗi trang</span>
            <select
              value={pageSize}
              disabled={disabled}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {sizes.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
        )}
        {pageCount > 1 && (
          <div className="portal-page-buttons">
            <button
              type="button"
              disabled={disabled || safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
            >
              Trang trước
            </button>
            <span className="portal-page-compact">
              Trang {safePage}/{pageCount}
            </span>
            <div className="portal-page-numbers">
              {pages.map((item, idx) =>
                item === "…" ? (
                  <span key={`gap-${idx}`} className="portal-page-ellipsis" aria-hidden="true">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={item === safePage ? "active" : undefined}
                    aria-current={item === safePage ? "page" : undefined}
                    disabled={disabled}
                    onClick={() => onPageChange(item)}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              disabled={disabled || safePage >= pageCount}
              onClick={() => onPageChange(safePage + 1)}
            >
              Trang sau
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
  children,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    function onKeyDown(event) {
      if (event.key === "Escape" && !busy) onCancel?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="portal-modal-backdrop" role="presentation" onClick={() => !busy && onCancel?.()}>
      <div
        className="portal-modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="portal-confirm-title">{title}</h2>
        {message && <p className="portal-modal-message">{message}</p>}
        {children}
        <div className="portal-modal-actions">
          <button ref={cancelRef} type="button" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={danger ? "danger" : "primary"}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "Đang xử lý…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({ tone = "neutral", children }) {
  return <span className={`portal-badge portal-badge--${tone}`}>{children}</span>;
}
