import React, { useId, useState } from "react";
import { api } from "./api";
import BookManager, { Fields } from "./BookManager";
import Icon from "./Icon";
import PortalShell, { PortalKpis, portalRoleLabels } from "./PortalShell";
import { useResource } from "./useResource";

const adminRoles = ["admin"];
const navItems = [
  { id: "overview", label: "Tổng quan hệ thống", icon: "layers" },
  { id: "accounts", label: "Quản lý tài khoản", icon: "user" },
  { id: "books", label: "Quản lý sách", icon: "book" },
  { id: "ai", label: "Quản lý & Cấu hình AI", icon: "spark" },
];

const emptyDoc = { title: "", source: "", body: "" };
const emptyNewUser = { email: "", displayName: "", role: "customer", password: "" };

const roleOptions = [
  ["customer", "Khách hàng (customer)"],
  ["staff", "Nhà sách (staff)"],
  ["admin", "Quản trị (admin)"],
];

function useAdminAction() {
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action, reload) {
    if (busy) return;
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const message = await action();
      reload?.();
      setMsg(message || "Đã cập nhật");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return { busy, msg, setMsg, error, setError, run };
}

function AdminFeedback({ msg, error }) {
  return (
    <>
      {msg && (
        <p role="status" className="success-note">
          <Icon name="check" size={18} /> {msg}
        </p>
      )}
      {error && <p className="alert" role="alert">{error}</p>}
    </>
  );
}

function ResourceError({ resource }) {
  if (!resource.error) return null;
  return (
    <p role="alert" className="alert">
      {resource.error.message}{" "}
      <button type="button" onClick={resource.reload}>Thử lại</button>
    </p>
  );
}

function PasswordInput({ label, value, onChange, placeholder, inline = false }) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  const field = (
    <span className="password-field" style={inline ? { flex: "1 1 220px" } : undefined}>
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={inline ? label : undefined}
        autoComplete="new-password"
        minLength={8}
        maxLength={72}
        required
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? `Ẩn ${label.toLowerCase()}` : `Hiện ${label.toLowerCase()}`}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={18} />
      </button>
    </span>
  );

  if (inline) return field;

  return (
    <div className="admin-field">
      <label htmlFor={id}>{label}</label>
      {field}
    </div>
  );
}

function AccountManagement({ user, users }) {
  const [newUser, setNewUser] = useState(emptyNewUser);
  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [resetUserId, setResetUserId] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const formId = useId();
  const { busy, msg, setMsg, error, setError, run } = useAdminAction();
  const userList = Array.isArray(users.data) ? users.data : users.data?.items ?? [];

  const queryText = userQuery.trim().toLowerCase();
  const filteredUsers = userList.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (!queryText) return true;
    return (
      (u.email ?? "").toLowerCase().includes(queryText) ||
      (u.displayName ?? "").toLowerCase().includes(queryText)
    );
  });

  function handleCreateUser(e) {
    e.preventDefault();
    const email = newUser.email.trim();
    const displayName = newUser.displayName.trim();
    if (!email || !displayName) {
      setError("Vui lòng nhập đầy đủ email và tên hiển thị.");
      return;
    }
    if (newUser.password.length < 8) {
      setError("Mật khẩu phải có ít nhất 8 ký tự.");
      return;
    }
    run(async () => {
      const created = await api("admin/users", "POST", {
        email,
        displayName,
        role: newUser.role,
        password: newUser.password,
      });
      setNewUser(emptyNewUser);
      const targetEmail = created?.email ?? email;
      const targetRole = portalRoleLabels[created?.role ?? newUser.role] ?? newUser.role;
      return `Đã cấp tài khoản mới cho ${targetEmail} (${targetRole}).`;
    }, users.reload);
  }

  function handleUpdateUser(targetUser, patch, successMessage) {
    if (user?.id && targetUser.id === user.id) return;
    run(async () => {
      await api(`admin/users/${encodeURIComponent(targetUser.id)}`, "PATCH", patch);
      return successMessage;
    }, users.reload);
  }

  function handleResetPassword(e, targetUser) {
    e.preventDefault();
    if (resetPassword.length < 8) {
      setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }
    run(async () => {
      const res = await api(
        `admin/users/${encodeURIComponent(targetUser.id)}/reset-password`,
        "POST",
        { newPassword: resetPassword },
      );
      setResetUserId(null);
      setResetPassword("");
      return res?.message || `Đã cấp lại mật khẩu mới cho ${targetUser.email}.`;
    }, users.reload);
  }

  return (
    <section className="portal-section portal-accounts">
      <AdminFeedback msg={msg} error={error} />
      <fieldset disabled={busy}>
        <form className="portal-panel panel admin-user-form" onSubmit={handleCreateUser}>
          <h2>Cấp tài khoản mới</h2>
          <div className="contact-fields">
            <div className="admin-field">
              <label htmlFor={`${formId}-email`}>Email</label>
              <input
                id={`${formId}-email`}
                type="email"
                required
                maxLength={254}
                placeholder="nhanvien@conan.vn"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
            </div>
            <div className="admin-field">
              <label htmlFor={`${formId}-displayName`}>Tên hiển thị</label>
              <input
                id={`${formId}-displayName`}
                type="text"
                required
                maxLength={100}
                placeholder="Tên nhân viên hoặc khách hàng"
                value={newUser.displayName}
                onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
              />
            </div>
          </div>
          <div className="contact-fields">
            <div className="admin-field">
              <label htmlFor={`${formId}-role`}>Vai trò</label>
              <select
                id={`${formId}-role`}
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              >
                {roleOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <PasswordInput
              label="Mật khẩu"
              value={newUser.password}
              onChange={(password) => setNewUser({ ...newUser, password })}
              placeholder="Tối thiểu 8 ký tự"
            />
          </div>
          <p className="field-hint">
            Mật khẩu tối thiểu 8 ký tự. Tài khoản có thể đăng nhập ngay sau khi cấp.
          </p>
          <div className="actions">
            <button className="primary">Cấp tài khoản mới</button>
          </div>
        </form>

        <div className="admin-user-toolbar">
          <input
            type="search"
            placeholder="Tìm theo email hoặc tên hiển thị…"
            aria-label="Tìm kiếm tài khoản"
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
          />
          <select
            aria-label="Lọc theo vai trò"
            style={{ width: "auto", flex: "0 1 210px" }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">Tất cả vai trò</option>
            {roleOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={users.reload}
            disabled={users.loading}
          >
            <Icon name="refresh" size={17} /> Làm mới
          </button>
          <span className="result-count">{filteredUsers.length} tài khoản</span>
        </div>

        {users.loading && !users.data && (
          <p role="status" className="loading-state">
            Đang tải danh sách tài khoản…
          </p>
        )}
        <ResourceError resource={users} />

        {!users.loading && !users.error && filteredUsers.length === 0 && (
          <p className="panel">
            {userList.length
              ? "Không tìm thấy tài khoản phù hợp với bộ lọc."
              : "Chưa có tài khoản nào."}
          </p>
        )}

        {!!filteredUsers.length && (
          <div className="admin-user-list">
            {filteredUsers.map((u) => {
              const isSelf = Boolean(user?.id && u.id === user.id);
              const isActive = Boolean(u.active);
              const isResetOpen = resetUserId === u.id;
              return (
                <article className="admin-user-card" key={u.id}>
                  <div className="admin-user-head">
                    <div>
                      <h3>
                        {u.displayName || u.email}
                        {isSelf ? " (Bạn)" : ""}
                      </h3>
                      <small>{u.email}</small>
                    </div>
                    <div className="actions">
                      <span className={`role-badge role-badge--${u.role}`}>
                        {portalRoleLabels[u.role] ?? u.role}
                      </span>
                      <span
                        className={`status-pill ${
                          isActive ? "status-pill--active" : "status-pill--locked"
                        }`}
                      >
                        {isActive ? "Hoạt động" : "Đã khóa"}
                      </span>
                    </div>
                  </div>

                  <div className="admin-user-controls">
                    <select
                      aria-label={`Vai trò của ${u.displayName || u.email}`}
                      value={u.role}
                      disabled={isSelf}
                      onChange={(e) => {
                        const nextRole = e.target.value;
                        handleUpdateUser(
                          u,
                          { role: nextRole },
                          `Đã đổi vai trò của ${u.email} thành ${portalRoleLabels[nextRole] ?? nextRole}.`,
                        );
                      }}
                    >
                      {roleOptions.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() =>
                        handleUpdateUser(
                          u,
                          { active: !isActive },
                          isActive
                            ? `Đã khóa tài khoản ${u.email}.`
                            : `Đã mở khóa tài khoản ${u.email}.`,
                        )
                      }
                    >
                      {isActive ? "Khóa" : "Mở khóa"}
                    </button>

                    <button
                      type="button"
                      aria-expanded={isResetOpen}
                      onClick={() => {
                        setError("");
                        setMsg("");
                        setResetPassword("");
                        setResetUserId((current) => (current === u.id ? null : u.id));
                      }}
                    >
                      Cấp lại mật khẩu
                    </button>
                  </div>

                  {isSelf && (
                    <p className="field-hint">
                      Không thể tự đổi vai trò hoặc khóa tài khoản đang đăng nhập.
                    </p>
                  )}

                  {isResetOpen && (
                    <form
                      className="admin-reset-box"
                      onSubmit={(e) => handleResetPassword(e, u)}
                    >
                      <PasswordInput
                        inline
                        label={`Mật khẩu mới cho ${u.displayName || u.email}`}
                        value={resetPassword}
                        onChange={setResetPassword}
                        placeholder="Mật khẩu mới (tối thiểu 8 ký tự)"
                      />
                      <button className="primary">Xác nhận cấp lại</button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetUserId(null);
                          setResetPassword("");
                        }}
                      >
                        Hủy
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </fieldset>
    </section>
  );
}

function AiSettings({ settings }) {
  const { busy, msg, error, run } = useAdminAction();
  const [draft, setDraft] = useState({});
  const form = { ...settings.data, ...draft };
  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  function save(event) {
    event.preventDefault();
    const llmApiKey = draft.llmApiKey?.trim();
    run(async () => {
      await api("assistant/settings", "PUT", {
        enabled: form.enabled,
        llmApiUrl: form.llmApiUrl.trim(),
        llmModel: form.llmModel.trim(),
        temperature: Number(form.temperature),
        maxTokens: Number(form.maxTokens),
        systemNote: form.systemNote,
        ...(llmApiKey ? { llmApiKey } : {}),
      });
      setDraft({});
      return "Đã lưu cấu hình AI.";
    }, settings.reload);
  }

  return (
    <section className="portal-card portal-ai-settings">
      <h2>Cấu hình trợ lý AI</h2>
      <AdminFeedback msg={msg} error={error} />
      <ResourceError resource={settings} />
      {settings.loading && <p className="loading-state" role="status">Đang tải cấu hình AI…</p>}
      {settings.data && (
        <form onSubmit={save}>
          <fieldset className="ai-settings-form" disabled={busy || settings.loading}>
            <label className="portal-switch">
              <input
                type="checkbox"
                role="switch"
                checked={form.enabled}
                onChange={(event) => update("enabled", event.target.checked)}
              />
              Bật trợ lý AI
            </label>
            <label>
              URL endpoint 9Router
              <input
                type="url"
                maxLength={500}
                placeholder="https://9router.example.com/v1"
                value={form.llmApiUrl}
                onChange={(event) => update("llmApiUrl", event.target.value)}
              />
            </label>
            <label>
              API Key
              <input
                name="llmApiKey"
                type="password"
                autoComplete="off"
                maxLength={500}
                placeholder={settings.data.hasApiKey ? "Đã cấu hình · Để trống để giữ nguyên" : "Nhập API Key"}
                value={draft.llmApiKey ?? ""}
                onChange={(event) => update("llmApiKey", event.target.value)}
              />
            </label>
            <label>
              Tên model
              <input
                maxLength={120}
                value={form.llmModel}
                onChange={(event) => update("llmModel", event.target.value)}
              />
            </label>
            <label>
              Temperature
              <input
                type="number"
                min={0}
                max={1.5}
                step="any"
                value={form.temperature}
                onChange={(event) => update("temperature", event.target.value)}
                required
              />
            </label>
            <label>
              Số token tối đa (max_tokens)
              <input
                type="number"
                min={64}
                max={2000}
                step={1}
                value={form.maxTokens}
                onChange={(event) => update("maxTokens", event.target.value)}
                required
              />
            </label>
            <label>
              Hướng dẫn bổ sung cho AI
              <textarea
                maxLength={2000}
                value={form.systemNote}
                onChange={(event) => update("systemNote", event.target.value)}
              />
            </label>
            <div className="actions">
              <button type="submit" className="primary">{busy ? "Đang lưu…" : "Lưu cấu hình AI"}</button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}

function AiDocuments() {
  const [doc, setDoc] = useState(emptyDoc);
  const { busy, msg, error, run } = useAdminAction();
  const documents = useResource("assistant/documents");
  const fromCatalog = Boolean(doc.id && !doc.id.startsWith("doc-"));

  return (
    <section className="portal-section portal-ai-documents">
      <AdminFeedback msg={msg} error={error} />
      <fieldset disabled={busy}>
        <form
          className="portal-panel panel admin-documents"
          onSubmit={(e) => {
            e.preventDefault();
            if (fromCatalog) return;
            run(async () => {
              const { id, title, source, body } = doc;
              await api(
                "assistant/documents" + (id ? "/" + encodeURIComponent(id) : ""),
                id ? "PUT" : "POST",
                { title, source, body },
              );
              setDoc(emptyDoc);
              return "Đã lưu và lập chỉ mục tài liệu.";
            }, documents.reload);
          }}
        >
          <h2>Tài liệu tri thức AI</h2>
          <ResourceError resource={documents} />
          <label htmlFor="admin-document">Chọn tài liệu</label>
          <select
            id="admin-document"
            value={doc.id ?? ""}
            onChange={(e) =>
              setDoc(documents.data?.find((d) => d.id === e.target.value) ?? emptyDoc)
            }
          >
            <option value="">
              {documents.loading ? "Đang tải tài liệu…" : "Tài liệu mới"}
            </option>
            {documents.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
                {d.id.startsWith("book-") ? " · Từ danh mục" : ""}
              </option>
            ))}
          </select>
          {fromCatalog && (
            <p>Để cập nhật tài liệu này, sửa bộ truyện tương ứng trong mục Quản lý sách.</p>
          )}
          <fieldset disabled={fromCatalog}>
            <Fields
              value={doc}
              set={setDoc}
              fields={{
                title: ["Tiêu đề", 180],
                source: ["Nguồn", 240],
                body: ["Nội dung", 12000],
              }}
            />
          </fieldset>
          {!fromCatalog && (
            <div className="actions">
              <button className="primary">Lưu và lập chỉ mục</button>
              {doc.id && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Xóa tài liệu đã chọn?")) {
                      run(async () => {
                        await api(
                          "assistant/documents/" + encodeURIComponent(doc.id),
                          "DELETE",
                        );
                        setDoc(emptyDoc);
                        return "Đã xóa tài liệu.";
                      }, documents.reload);
                    }
                  }}
                >
                  Xóa tài liệu
                </button>
              )}
            </div>
          )}
        </form>
      </fieldset>
    </section>
  );
}

function AdminOverview({ users, settings, catalog, onTabChange }) {
  const list = Array.isArray(users.data) ? users.data : users.data?.items;
  const count = (role) => list?.filter((account) => account.role === role).length;

  return (
    <section className="portal-section portal-overview" aria-label="Tổng quan hệ thống" style={{ display: "grid", gap: 16 }}>
      <ResourceError resource={users} />
      <ResourceError resource={catalog} />
      <ResourceError resource={settings} />
      <PortalKpis
        label="Chỉ số hệ thống"
        items={[
          { label: "Tổng tài khoản", value: list?.length, icon: "user" },
          { label: "Admin", value: count("admin"), icon: "layers" },
          { label: "Nhà sách", value: count("staff"), icon: "bag" },
          { label: "Khách hàng", value: count("customer"), icon: "user" },
          { label: "Tổng đầu sách", value: catalog.data?.length, icon: "book" },
          {
            label: "Trạng thái AI",
            value: settings.data && (settings.data.enabled ? "Đang bật" : "Đã tắt"),
            icon: "spark",
          },
        ]}
      />
      <section className="portal-card portal-quick-actions">
        <h2>Thao tác nhanh</h2>
        <div className="actions">
          {navItems.slice(1).map(({ id, label, icon }) => (
            <button type="button" key={id} onClick={() => onTabChange(id)}>
              <Icon name={icon} size={18} /> {label} <Icon name="chevron" size={16} />
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}

export default function Admin({ catalog, user, onAuthSuccess, onLogout, onGoStorefront }) {
  const [activeTab, setActiveTab] = useState("overview");
  const authorized = adminRoles.includes(user?.role);
  const adminId = authorized ? user.id : null;
  const users = useResource(authorized ? "admin/users" : null, 0, adminId);
  const settings = useResource(authorized ? "assistant/settings" : null, 0, adminId);

  return (
    <PortalShell
      theme="admin"
      brandTitle="Trang Admin"
      brandSubtitle="Quản trị hệ thống Conan"
      user={user}
      allowedRoles={adminRoles}
      onAuthSuccess={onAuthSuccess}
      onLogout={onLogout}
      onGoStorefront={onGoStorefront}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === "overview" && (
        <AdminOverview users={users} settings={settings} catalog={catalog} onTabChange={setActiveTab} />
      )}
      {activeTab === "accounts" && <AccountManagement key={adminId} user={user} users={users} />}
      {activeTab === "books" && (
        <section className="portal-section portal-books" aria-label="Quản lý sách">
          <BookManager key={adminId} catalog={catalog} allowArchive={true} />
        </section>
      )}
      {activeTab === "ai" && (
        <div className="portal-section portal-ai" key={adminId} style={{ display: "grid", gap: 16 }}>
          <AiSettings settings={settings} />
          <AiDocuments />
        </div>
      )}
    </PortalShell>
  );
}
