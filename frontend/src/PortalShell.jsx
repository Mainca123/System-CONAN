import React, { useEffect, useId, useRef, useState } from "react";
import { api } from "./api";
import Icon from "./Icon";

export const portalRoleLabels = {
  admin: "Quản trị",
  staff: "Nhà sách",
  customer: "Khách hàng",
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

function followStorefrontLink(event, onGoStorefront) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onGoStorefront();
}

function accessDenied(user) {
  return `Tài khoản hiện tại (${user.email}) không có quyền truy cập khu vực này.`;
}

function PortalLogin({ theme, brandTitle, brandSubtitle, user, allowedRoles, onAuthSuccess, onLogout, onGoStorefront }) {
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
        await api("auth/logout", "POST");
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
            <button type="button" className="primary" onClick={signOut} disabled={busy}>
              Đăng xuất để đổi tài khoản
            </button>
            <button type="button" onClick={onGoStorefront} disabled={busy}>Về trang cửa hàng</button>
          </div>
        ) : (
          <>
            <fieldset disabled={busy}>
              <form className="portal-login-form" onSubmit={signIn}>
                <label>
                  Email
                  <input name="email" type="email" autoComplete="username" maxLength={254} required />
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
                  {busy ? "Đang đăng nhập…" : "Đăng nhập hệ thống"}
                  <Icon name="arrow" size={18} />
                </button>
              </form>
            </fieldset>
            <a
              className="portal-login-back"
              href="/"
              aria-disabled={busy || undefined}
              onClick={(event) => {
                if (busy) {
                  event.preventDefault();
                } else {
                  followStorefrontLink(event, onGoStorefront);
                }
              }}
            >
              <Icon name="back" size={17} /> Về trang cửa hàng
            </a>
          </>
        )}
      </section>
    </main>
  );
}

function PortalWorkspace({
  theme, brandTitle, brandSubtitle, user, onLogout, onGoStorefront,
  navItems, activeTab, onTabChange, children,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarId = useId();
  const sidebar = useRef(null);
  const menuButton = useRef(null);
  const main = useRef(null);
  const current = navItems.find((item) => item.id === activeTab);
  const roleLabel = portalRoleLabels[user.role] ?? user.role;

  function closeMenu() {
    setMenuOpen(false);
    menuButton.current?.focus();
  }

  useEffect(() => {
    if (!menuOpen) return;
    sidebar.current?.querySelector('[aria-current="page"]')?.focus();
    function onKeyDown(event) {
      if (event.key === "Escape") closeMenu();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <div className={`portal-shell portal-shell--${theme}`}>
      {menuOpen && (
        <button
          type="button"
          className="portal-backdrop"
          aria-label="Đóng menu"
          tabIndex={-1}
          onClick={closeMenu}
        />
      )}
      <aside id={sidebarId} ref={sidebar} className={`portal-sidebar${menuOpen ? " open" : ""}`}>
        <PortalBrand theme={theme} title={brandTitle} subtitle={brandSubtitle} />
        <nav className="portal-nav" aria-label={brandTitle}>
          {navItems.map(({ id, label, icon, badge }) => (
            <button
              key={id}
              type="button"
              className={`portal-nav-item${id === activeTab ? " active" : ""}`}
              aria-current={id === activeTab ? "page" : undefined}
              onClick={() => {
                setMenuOpen(false);
                onTabChange(id);
                main.current?.focus();
              }}
            >
              <Icon name={icon} size={19} />
              <span>{label}</span>
              {badge != null && <span className="portal-nav-badge">{badge}</span>}
            </button>
          ))}
        </nav>
        <div className="portal-sidebar-footer">
          <a className="portal-back-link" href="/" onClick={(event) => followStorefrontLink(event, onGoStorefront)}>
            <Icon name="back" size={17} /> Về trang người dùng
          </a>
        </div>
      </aside>
      <div className="portal-frame">
        <header className="portal-header">
          <button
            ref={menuButton}
            type="button"
            className="portal-menu-btn"
            aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={menuOpen}
            aria-controls={sidebarId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <h1 className="portal-header-title">{current?.label ?? brandTitle}</h1>
          <div className="portal-header-actions">
            <div className="portal-user-chip">
              <Icon name="user" size={17} />
              <span className="portal-user-name">{user.displayName || user.email}</span>
              <span className={`role-badge role-badge--${user.role}`}>{roleLabel}</span>
            </div>
            <button type="button" className="portal-storefront-btn" onClick={onGoStorefront}>
              Về cửa hàng <Icon name="external" size={16} />
            </button>
            <button type="button" className="portal-logout-btn" onClick={onLogout}>Đăng xuất</button>
          </div>
        </header>
        <main id="main-content" ref={main} className="portal-main" tabIndex={-1}>{children}</main>
        <footer className="portal-footer">
          <span>© Nhà sách Conan · {brandTitle}</span>
          <span><span className={`role-badge role-badge--${user.role}`}>{roleLabel}</span> · Hệ thống quản trị v2.0</span>
        </footer>
      </div>
    </div>
  );
}

export default function PortalShell({
  theme, brandTitle, brandSubtitle, user, allowedRoles, onAuthSuccess, onLogout, onGoStorefront,
  navItems, activeTab, onTabChange, children,
}) {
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
  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <PortalLogin
        theme={theme}
        brandTitle={brandTitle}
        brandSubtitle={brandSubtitle}
        user={user}
        allowedRoles={allowedRoles}
        onAuthSuccess={onAuthSuccess}
        onLogout={onLogout}
        onGoStorefront={onGoStorefront}
      />
    );
  }
  return (
    <PortalWorkspace
      theme={theme}
      brandTitle={brandTitle}
      brandSubtitle={brandSubtitle}
      user={user}
      onLogout={onLogout}
      onGoStorefront={onGoStorefront}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={onTabChange}
    >
      {children}
    </PortalWorkspace>
  );
}
