import React, { useId, useState } from "react";
import { api } from "./api";
import BookManager, { Fields } from "./BookManager";
import { useResource } from "./useResource";
import Icon from "./Icon";

const emptyDoc = { title: "", source: "", body: "" };
const emptyNewUser = { email: "", displayName: "", role: "customer", password: "" };

const sections = [
  ["Quản lý sách", "layers"],
  ["Quản lý tài khoản", "user"],
  ["Tài liệu AI", "spark"],
];

const roleOptions = [
  ["customer", "Khách hàng (customer)"],
  ["staff", "Nhà sách (staff)"],
  ["admin", "Quản trị (admin)"],
];

const roleLabels = {
  customer: "Khách hàng",
  staff: "Nhà sách",
  admin: "Quản trị",
};

/**
 * Password input with minimum 8-character constraint and visibility toggle.
 */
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
        style={{ padding: 0, minHeight: 32 }}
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

/**
 * Admin console for catalog management, account/password administration, and AI documents.
 */
export default function Admin({ catalog, user }) {
  const [page, setPage] = useState("Quản lý sách");
  const [doc, setDoc] = useState(emptyDoc);
  const [newUser, setNewUser] = useState(emptyNewUser);
  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [resetUserId, setResetUserId] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const formId = useId();

  const users = useResource(page === "Quản lý tài khoản" ? "admin/users" : null);
  const documents = useResource(page === "Tài liệu AI" ? "assistant/documents" : null);

  const userList = Array.isArray(users.data) ? users.data : users.data?.items ?? [];
  const adminCount = userList.filter((u) => u.role === "admin").length;
  const staffCount = userList.filter((u) => u.role === "staff").length;
  const customerCount = userList.filter((u) => u.role === "customer").length;

  const queryText = userQuery.trim().toLowerCase();
  const filteredUsers = userList.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (!queryText) return true;
    return (
      (u.email ?? "").toLowerCase().includes(queryText) ||
      (u.displayName ?? "").toLowerCase().includes(queryText)
    );
  });

  const fromCatalog = Boolean(doc.id && !doc.id.startsWith("doc-"));

  async function run(fn, reload) {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const message = await fn();
      reload?.();
      setMsg(typeof message === "string" && message ? message : "Đã cập nhật");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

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
      const targetRole = roleLabels[created?.role ?? newUser.role] ?? newUser.role;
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
    <section className="admin-page">
      <div className="page-heading">
        <h1>Quản trị nhà sách</h1>
      </div>
      <div className="admin-layout">
        <div className="admin-navigation panel" role="group" aria-label="Mục quản trị">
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
                setResetUserId(null);
                setResetPassword("");
              }}
            >
              <Icon name={icon} size={19} /> {p} <Icon name="chevron" size={15} />
            </button>
          ))}
        </div>

        <div className="admin-content">
          {page === "Quản lý sách" && <BookManager catalog={catalog} allowArchive={true} />}

          {page !== "Quản lý sách" && (
            <>
              {msg && (
                <p role="status" className="success-note">
                  <Icon name="check" size={18} /> {msg}
                </p>
              )}
              {error && (
                <p className="alert" role="alert">
                  {error}
                </p>
              )}
            </>
          )}

          {page === "Quản lý tài khoản" && (
            <fieldset disabled={busy}>
              <div className="admin-stats" aria-label="Thống kê tài khoản">
                <div className="stat-card">
                  <small>Tổng tài khoản</small>
                  <strong>{userList.length}</strong>
                </div>
                <div className="stat-card">
                  <small>Quản trị</small>
                  <strong>{adminCount}</strong>
                </div>
                <div className="stat-card">
                  <small>Nhà sách</small>
                  <strong>{staffCount}</strong>
                </div>
                <div className="stat-card">
                  <small>Khách hàng</small>
                  <strong>{customerCount}</strong>
                </div>
              </div>

              <form className="panel admin-user-form" onSubmit={handleCreateUser}>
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
              {users.error && (
                <p role="alert" className="alert">
                  {users.error.message}{" "}
                  <button type="button" onClick={users.reload}>
                    Thử lại
                  </button>
                </p>
              )}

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
                              {roleLabels[u.role] ?? u.role}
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
                                `Đã đổi vai trò của ${u.email} thành ${roleLabels[nextRole] ?? nextRole}.`,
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
          )}

          {page === "Tài liệu AI" && (
            <fieldset disabled={busy}>
              <form
                className="panel admin-documents"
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
                  }, documents.reload);
                }}
              >
                <h2>Tài liệu AI</h2>
                {documents.error && (
                  <p role="alert" className="alert">
                    {documents.error.message}{" "}
                    <button type="button" onClick={documents.reload}>
                      Tải lại tài liệu
                    </button>
                  </p>
                )}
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
          )}
        </div>
      </div>
    </section>
  );
}
