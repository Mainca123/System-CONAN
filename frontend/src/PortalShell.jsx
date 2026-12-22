import React, { useEffect, useId, useRef, useState } from "react";
import { api } from "./api";
import { labelFor } from "./portalLabels";
import Icon from "./Icon";

export const portalRoleLabels = {
  admin: labelFor("role", "admin"),
  staff: labelFor("role", "staff"),
  customer: labelFor("role", "customer"),
};

export function ListState({ resource, children }) {
  if (resource.loading) return <p className="loading-state" role="status">Đang tải dữ liệu…</p>;
  if (resource.error) return null;
  return <p className="empty-hint">{children}</p>;
}

export function PortalKpis({ label, items }) {
  return (
    <div className="portal-kpi-grid" role="group" aria-label={label}>
      {items.map(({ label, value, icon }) => (
        <div className="portal-kpi-card stat-card" key={label}>
          <span className="portal-kpi-icon"><Icon name={icon} size={21} /></span>
          <small>{label}</small>
          <strong>{value ?? "—"}</strong>
        </div>
      ))}
    </div>
  );
}

function PortalBrand({ theme, title, subtitle, login = false }) {
  const Title = login ? "h1" : "strong";
  return (
    <div className="portal-brand">
      <span className={login ? "portal-login-icon" : "portal-brand-mark"}>
        <Icon name={theme === "admin" ? "layers" : "book"} size={24} />
      </span>
      <div className="portal-brand-text">
        <Title>{title}</Title>
        {login ? <p>{subtitle}</p> : <small>{subtitle}</small>}
      </div>
    </div>
  );
}

function accessDenied(user) {
  return `Tài khoản hiện tại (${user.email}) không có quyền truy cập khu vực này.`;
}

function PortalLogin({ theme, brandTitle, brandSubtitle, user, allowedRoles, onAuthSuccess, onLogout }) {
  const passwordId = useId();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [rejectedUser, setRejectedUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deniedUser = user || rejectedUser;

  async function signIn(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setPasswordVisible(false);
    try {
      const account = await api("auth/login", "POST", {
        email: form.get("email").trim(),
        password: form.get("password"),
      });
      if (allowedRoles.includes(account.role)) {
        await onAuthSuccess(account);
      } else {
        // Login has already issued a session cookie for this account.
        setRejectedUser(account);
        await onLogout();
        setRejectedUser(null);
        setError(accessDenied(account));
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await onLogout();
      setRejectedUser(null);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className={`portal-login-screen portal-login-screen--${theme}`}>
      <section className="portal-login-card panel" aria-label={brandTitle}>
        <PortalBrand theme={theme} title={brandTitle} subtitle={brandSubtitle} login />
        {deniedUser && <p className="alert portal-login-alert" role="alert">{accessDenied(deniedUser)}</p>}
        {error && <p className="alert portal-login-alert" role="alert">{error}</p>}
        {deniedUser ? (
          <div className="portal-login-actions actions">
            <p>Đăng xuất sẽ kết thúc phiên trên các thẻ khác.</p>
            <button type="button" className="primary" onClick={signOut} disabled={busy}>
              Đăng xuất
            </button>
          </div>
        ) : (
          <>
            <fieldset disabled={busy}>
              <form className="portal-login-form" onSubmit={signIn}>
                <label>
                  Email
                  <input autoFocus name="email" type="email" autoComplete="username" maxLength={254} required />
                </label>
                <div className="portal-login-field">
                  <label htmlFor={passwordId}>Mật khẩu</label>
                  <span className="password-field">
                    <input
                      id={passwordId}
                      name="password"
                      type={passwordVisible ? "text" : "password"}
                      autoComplete="current-password"
                      maxLength={72}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={passwordVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      aria-pressed={passwordVisible}
                      onClick={() => setPasswordVisible((visible) => !visible)}
                    >
                      <Icon name={passwordVisible ? "eyeOff" : "eye"} size={18} />
                    </button>
                  </span>
                </div>
                <button type="submit" className="portal-login-submit primary">
                  {busy ? "Đang đăng nhập…" : "Đăng nhập"}
                  <Icon name="arrow" size={18} />
                </button>
              </form>
            </fieldset>
          </>
        )}
      </section>
    </main>
  );
}

function PortalWorkspace({
  theme, brandTitle, brandSubtitle, user, onLogout,
  navItems, activeTab, onTabChange, navigationBusy, children,
}) {
  const root = theme === "admin" ? "/quan-tri" : "/nha-sach";
  const [unknownPath, setUnknownPath] = useState(() => window.location.pathname.replace(/\/+$/, "") !== root);
  function selectTab(id) {
    if (unknownPath) {
      window.history.replaceState(null, "", root);
      setUnknownPath(false);
    }
    onTabChange(id);
  }
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarId = useId();
  const sidebar = useRef(null);
  const menuButton = useRef(null);
  const main = useRef(null);
  const current = navItems.find((item) => item.id === activeTab);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const groups = new Map();
  for (const item of navItems) {
    const { group } = item;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(item);
  }

  useEffect(() => {
    let opener;
    function rememberFocus(event) {
      if (!event.target.closest(".portal-modal")) opener = event.target;
    }
    function trapFocus(event) {
      if (event.key !== "Tab") return;
      const modal = document.querySelector(".portal-modal");
      if (!modal) return;
      const controls = modal.querySelectorAll("button:enabled, input:enabled, select:enabled, textarea:enabled, a[href]");
      if (!controls.length) {
        event.preventDefault();
        return;
      }
      const first = controls[0], last = controls[controls.length - 1];
      if (!modal.contains(event.target) || event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    const observer = new MutationObserver(records => {
      if (records.some(record => [...record.removedNodes].some(node => node.classList?.contains("portal-modal-backdrop")))
          && document.activeElement === document.body && opener?.isConnected) opener.focus();
    });
    observer.observe(document.getElementById("root"), { childList: true, subtree: true });
    document.addEventListener("focusin", rememberFocus);
    document.addEventListener("keydown", trapFocus);
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", rememberFocus);
      document.removeEventListener("keydown", trapFocus);
    };
  }, []);

  const [hasHeading, setHasHeading] = useState(true);
  useEffect(() => {
    const updateWorkspace = () => {
      const title = main.current?.querySelector("h1");
      setHasHeading(Boolean(title));
      document.title = (title?.textContent || current?.label) + " · " + brandTitle;
    };
    updateWorkspace();
    const observer = new MutationObserver(updateWorkspace);
    observer.observe(main.current, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [current?.label, brandTitle]);
  const Context = hasHeading ? "span" : "h1";

  async function signOut() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    setLogoutError("");
    try {
      await onLogout();
    } catch (error) {
      setLogoutError(error.message || "Đăng xuất chưa thành công. Vui lòng thử lại.");
    } finally {
      setLogoutBusy(false);
    }
  }

  function closeMenu() {
    setMenuOpen(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  }

  useEffect(() => {
    const selected = sidebar.current?.querySelector('[aria-current="page"]');
    selected?.scrollIntoView({ block: "nearest" });
    if (!menuOpen) return;
    const skip = document.querySelector(".skip-link");
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (skip) skip.inert = true;
    selected?.focus();
    const wide = window.matchMedia("(min-width: 961px)");
    const resize = () => { if (wide.matches) setMenuOpen(false); };
    wide.addEventListener("change", resize);
    return () => {
      document.body.style.overflow = previous;
      if (skip) skip.inert = false;
      wide.removeEventListener("change", resize);
    };
  }, [menuOpen, activeTab]);

  function drawerKey(event) {
    if (!menuOpen) return;
    if (event.key === "Escape") closeMenu();
    if (event.key !== "Tab") return;
    const buttons = sidebar.current.querySelectorAll("button:not(:disabled)");
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  const chip = <div className="portal-user-chip">
    <Icon name="user" size={17} />
    <span className="portal-user-name">{user.displayName || user.email}</span>
    <span className={`role-badge role-badge--${user.role}`}>{labelFor("role", user.role)}</span>
  </div>;

  return (
    <div className={`portal-shell portal-shell--${theme}`}>
      {menuOpen && <div className="portal-backdrop" aria-hidden="true" onClick={closeMenu} />}
      <aside id={sidebarId} ref={sidebar} className={`portal-sidebar${menuOpen ? " open" : ""}`}
        role={menuOpen ? "dialog" : undefined} aria-modal={menuOpen || undefined} aria-label="Trình đơn"
        onKeyDown={drawerKey}>
        {menuOpen && <button type="button" onClick={closeMenu}><Icon name="close" />Đóng trình đơn</button>}
        <PortalBrand theme={theme} title={brandTitle} subtitle={brandSubtitle} />
        {menuOpen && chip}
        <nav className="portal-nav" aria-label={brandTitle}>
          {[...groups].map(([group, items]) => (
            <section className="portal-nav-group" key={group || theme}>
              {group && <h2 className="portal-nav-group-label">{group.toLocaleUpperCase("vi")}</h2>}
              {items.map(({ id, label, icon, badge }) => (
                <button key={id} type="button" disabled={navigationBusy} className={`portal-nav-item${id === activeTab ? " active" : ""}`}
                  aria-current={id === activeTab ? "page" : undefined}
                  onClick={() => {
                    setMenuOpen(false);
                    selectTab(id);
                    requestAnimationFrame(() => {
                      if (!document.querySelector(".portal-modal")) (main.current?.querySelector("h1") || main.current)?.focus();
                    });
                  }}>
                  <Icon name={icon} size={19} />
                  <span>{label}</span>
                  {badge != null && <span className="portal-nav-badge">{badge}</span>}
                </button>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <div className="portal-frame" inert={menuOpen} aria-hidden={menuOpen || undefined}>
        <header className="portal-header">
          <button ref={menuButton} type="button" className="portal-menu-btn"
            aria-label={menuOpen ? "Đóng trình đơn" : "Mở trình đơn"}
            aria-expanded={menuOpen} aria-controls={sidebarId} onClick={() => setMenuOpen(true)}>
            <span aria-hidden="true">☰</span>
          </button>
          <Context className="portal-header-context">{current?.label ?? brandTitle}</Context>
          <div className="portal-header-actions">
            {chip}
            <button type="button" className="portal-logout-btn" disabled={logoutBusy || navigationBusy} onClick={signOut}>
              {logoutBusy ? "Đang đăng xuất…" : "Đăng xuất"}
            </button>
          </div>
        </header>
        {logoutError && <p className="alert portal-logout-error" role="alert">{logoutError}</p>}
        <main id="main-content" ref={main} className="portal-main" tabIndex={-1}>
          {unknownPath ? <section className="portal-card">
            <h1>Không tìm thấy mục này</h1>
            <button type="button" onClick={() => selectTab("overview")}>Về tổng quan</button>
          </section> : children}
        </main>
        <footer className="portal-footer">© Nhà sách Conan</footer>
      </div>
    </div>
  );
}

export default function PortalShell(props) {
  const { theme, brandTitle, brandSubtitle, user, allowedRoles } = props;
  if (user === undefined) {
    return (
      <main id="main-content" tabIndex={-1} className={`portal-login-screen portal-login-screen--${theme}`}>
        <section className="portal-login-card panel">
          <PortalBrand theme={theme} title={brandTitle} subtitle={brandSubtitle} login />
          <p className="loading-state" role="status">Đang kiểm tra phiên đăng nhập…</p>
        </section>
      </main>
    );
  }
  if (!user || !allowedRoles.includes(user.role)) return <PortalLogin {...props} />;
  return <PortalWorkspace {...props} />;
}
