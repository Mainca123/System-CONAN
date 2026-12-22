import React, { useId, useState } from "react";
import { api } from "./api";
import BookManager, { Fields } from "./BookManager";
import Icon from "./Icon";
import { ReconciliationPanel, ReturnsPanel } from "./OperationsPanels";
import PortalShell, { ListState, PortalKpis, portalRoleLabels } from "./PortalShell";
import { useResource } from "./useResource";

const adminRoles = ["admin"];
const navItems = [
  { id: "overview", label: "Tổng quan hệ thống", icon: "layers" },
  { id: "accounts", label: "Quản lý tài khoản", icon: "user" },
  { id: "books", label: "Quản lý sách", icon: "book" },
  { id: "stock-logs", label: "Nhật ký kho", icon: "box" },
  { id: "promotions", label: "Quản lý khuyến mãi", icon: "spark" },
  { id: "vouchers", label: "Quản lý Voucher", icon: "bag" },
  { id: "reconciliation", label: "Đối soát thanh toán", icon: "bag" },
  { id: "returns", label: "Yêu cầu hoàn trả", icon: "refresh" },
  { id: "business-ai", label: "Trợ lý kinh doanh", icon: "spark" },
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
          <div className="panel empty-state">
            <span className="surface-icon"><Icon name="user" size={24} /></span>
            {userList.length
              ? "Không tìm thấy tài khoản phù hợp với bộ lọc."
              : "Chưa có tài khoản nào."}
            {(roleFilter || userQuery) && <button type="button" onClick={() => { setRoleFilter(""); setUserQuery(""); }}>Xóa bộ lọc</button>}
          </div>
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

function VoucherManagement() {
  const vouchers = useResource("vouchers/admin");
  const { msg, error, busy, run, clear } = useAdminAction();
  const [form, setForm] = useState(() => {
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return {
      code: "",
      discountType: "PERCENT",
      discountValue: "10",
      minOrderValue: "0",
      maxDiscountAmount: "",
      startDate: now.toISOString().slice(0, 16),
      endDate: nextMonth.toISOString().slice(0, 16),
      quantity: "50",
      applicableGenre: "",
      usageLimitPerUser: "1",
      visibility: "PUBLIC",
    };
  });
  const [distributeTarget, setDistributeTarget] = useState({});

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function createVoucher(event) {
    event.preventDefault();
    run(async () => {
      await api("vouchers/admin", "POST", {
        code: form.code.trim().toUpperCase(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderValue: Number(form.minOrderValue) || 0,
        maxDiscountAmount: form.maxDiscountAmount.trim() ? Number(form.maxDiscountAmount) : null,
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        quantity: Number(form.quantity) || 0,
        active: true,
        applicableGenre: form.applicableGenre.trim() || null,
        usageLimitPerUser: form.usageLimitPerUser.trim() ? Number(form.usageLimitPerUser) : null,
        visibility: form.visibility,
      });
      setForm((current) => ({ ...current, code: "" }));
      return "Đã tạo mã giảm giá mới.";
    }, vouchers.reload);
  }

  function toggleVoucher(item) {
    run(async () => {
      await api(`vouchers/admin/${item.id}/active`, "PATCH", { active: !item.active });
      return `${!item.active ? "Đã bật" : "Đã tắt"} mã ${item.code}.`;
    }, vouchers.reload);
  }

  function distribute(item) {
    const owner = (distributeTarget[item.id] ?? "").trim();
    if (!owner) return;
    run(async () => {
      await api(`vouchers/admin/${item.id}/distribute`, "POST", { owner });
      setDistributeTarget((current) => ({ ...current, [item.id]: "" }));
      return `Đã phát mã ${item.code} cho ${owner}.`;
    });
  }

  const list = vouchers.data ?? [];

  return (
    <section className="portal-section portal-vouchers" aria-label="Quản lý Voucher" style={{ display: "grid", gap: 16 }}>
      <ResourceError resource={vouchers} />
      {error && <p role="alert" className="alert">{error}</p>}
      {msg && <p role="status" className="notice">{msg}</p>}

      <section className="portal-card">
        <h2>Tạo mã giảm giá (Voucher)</h2>
        <form onSubmit={createVoucher} className="portal-form" style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <label>
              Mã Voucher
              <input value={form.code} onChange={(e) => { clear(); updateField("code", e.target.value); }} maxLength={50} required />
            </label>
            <label>
              Loại giảm
              <select value={form.discountType} onChange={(e) => updateField("discountType", e.target.value)}>
                <option value="PERCENT">Phần trăm (%)</option>
                <option value="AMOUNT">Số tiền (đ)</option>
              </select>
            </label>
            <label>
              Giá trị giảm
              <input type="number" step="any" min="1" value={form.discountValue} onChange={(e) => updateField("discountValue", e.target.value)} required />
            </label>
            <label>
              Đơn tối thiểu (đ)
              <input type="number" min="0" value={form.minOrderValue} onChange={(e) => updateField("minOrderValue", e.target.value)} required />
            </label>
            <label>
              Giảm tối đa (đ)
              <input type="number" min="1" value={form.maxDiscountAmount} onChange={(e) => updateField("maxDiscountAmount", e.target.value)} />
            </label>
            <label>
              Số lượt toàn hệ thống
              <input type="number" min="0" value={form.quantity} onChange={(e) => updateField("quantity", e.target.value)} required />
            </label>
            <label>
              Giới hạn / khách
              <input type="number" min="1" value={form.usageLimitPerUser} onChange={(e) => updateField("usageLimitPerUser", e.target.value)} />
            </label>
            <label>
              Phạm vi
              <select value={form.visibility} onChange={(e) => updateField("visibility", e.target.value)}>
                <option value="PUBLIC">PUBLIC</option>
                <option value="CLAIM_REQUIRED">CLAIM_REQUIRED</option>
                <option value="PRIVATE">PRIVATE</option>
              </select>
            </label>
            <label>
              Thể loại áp dụng
              <input value={form.applicableGenre} onChange={(e) => updateField("applicableGenre", e.target.value)} placeholder="Để trống = tất cả" />
            </label>
            <label>
              Bắt đầu
              <input type="datetime-local" value={form.startDate} onChange={(e) => updateField("startDate", e.target.value)} required />
            </label>
            <label>
              Kết thúc
              <input type="datetime-local" value={form.endDate} onChange={(e) => updateField("endDate", e.target.value)} required />
            </label>
          </div>
          <div className="actions">
            <button className="primary" type="submit" disabled={busy}>Tạo Voucher</button>
          </div>
        </form>
      </section>

      <section className="portal-card">
        <div className="portal-card-head">
          <h2>Danh sách Voucher ({list.length})</h2>
          <button type="button" onClick={vouchers.reload} disabled={vouchers.loading}>
            <Icon name="refresh" size={16} /> Làm mới
          </button>
        </div>
        {!list.length ? <ListState resource={vouchers}>Chưa có mã giảm giá nào. Tạo mã đầu tiên ở biểu mẫu phía trên.</ListState> : (
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Giảm</th>
                  <th>Phạm vi</th>
                  <th>Còn lại</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.code}</strong></td>
                    <td>{item.discountType === "PERCENT" ? `${item.discountValue}%` : `${item.discountValue} đ`}</td>
                    <td><span className="badge">{item.visibility}</span></td>
                    <td>{item.quantity}</td>
                    <td>{item.active ? "Đang bật" : "Đã tắt"}</td>
                    <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" disabled={busy} onClick={() => toggleVoucher(item)}>
                        {item.active ? "Tắt" : "Bật"}
                      </button>
                      <input
                        placeholder="User ID phát mã"
                        value={distributeTarget[item.id] ?? ""}
                        onChange={(e) => setDistributeTarget((c) => ({ ...c, [item.id]: e.target.value }))}
                        style={{ width: 130 }}
                      />
                      <button type="button" disabled={busy || !(distributeTarget[item.id] ?? "").trim()} onClick={() => distribute(item)}>
                        Phát mã
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

function BusinessAssistantPanel() {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const starters = [
    "Thống kê doanh thu hiện tại",
    "Phân bố trạng thái đơn hàng",
    "Kiểm tra tồn kho sắp hết",
    "Tình trạng đối soát thanh toán",
  ];

  async function ask(text) {
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api("admin/assistant/ask", "POST", { question: q });
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    ask(question);
  }

  const metrics = result?.metrics ? Object.entries(result.metrics) : [];

  return (
    <section className="portal-card" aria-label="Trợ lý kinh doanh">
      <h2>Trợ lý phân tích kinh doanh (Read-only)</h2>
      <div className="filters" style={{ marginBottom: 12 }}>
        {starters.map((s) => (
          <button key={s} type="button" onClick={() => { setQuestion(s); ask(s); }} disabled={busy}>
            {s}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="portal-form" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input
          aria-label="Câu hỏi số liệu kinh doanh"
          placeholder="Hỏi về doanh thu, đơn hàng, tồn kho, đối soát…"
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          style={{ flex: 1 }}
        />
        <button className="primary" type="submit" disabled={busy || !question.trim()}>
          {busy ? "Đang tra…" : "Phân tích"}
        </button>
      </form>
      {error && <p role="alert" className="alert">{error}</p>}
      {result && (
        <div style={{ display: "grid", gap: 12 }}>
          <p role="status" className={result.refused ? "alert" : "notice"}>
            <span className="badge" style={{ marginRight: 8 }}>{result.intent}</span>
            {result.answer}
          </p>
          {metrics.length > 0 && (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Chỉ số</th>
                    <th>Giá trị</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map(([key, val]) => (
                    <tr key={key}>
                      <td><strong>{key}</strong></td>
                      <td>{String(val)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function StockLogsPanel() {
  const logs = useResource("catalog/stock-logs?limit=50");
  const list = logs.data ?? [];

  return (
    <section className="portal-card" style={{ marginTop: 16 }}>
      <div className="portal-card-head">
        <h2>Nhật ký kho gần đây ({list.length})</h2>
        <button type="button" onClick={logs.reload} disabled={logs.loading}>
          <Icon name="refresh" size={16} /> Làm mới
        </button>
      </div>
      <ResourceError resource={logs} />
      {!list.length ? <ListState resource={logs}>Chưa có biến động kho nào.</ListState> : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Loại</th>
                <th>Delta</th>
                <th>Tồn sau</th>
                <th>Đơn hàng</th>
                <th>Thực hiện</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {list.map((row) => (
                <tr key={row.id}>
                  <td>#{row.skuId}</td>
                  <td><span className="badge">{row.type}</span></td>
                  <td>{row.quantity > 0 ? `+${row.quantity}` : row.quantity}</td>
                  <td>{row.stockAfter}</td>
                  <td>{row.orderId ? row.orderId.slice(0, 8) : "—"}</td>
                  <td>{row.performedBy}</td>
                  <td>{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PromotionManagement() {
  const promotions = useResource("admin/promotions");
  const { msg, error, busy, run, clear } = useAdminAction();
  const [form, setForm] = useState(() => {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return {
      name: "",
      description: "",
      discountType: "PERCENT",
      discountValue: "10",
      startAt: now.toISOString().slice(0, 16),
      endAt: nextWeek.toISOString().slice(0, 16),
      priority: "10",
      usageLimit: "",
      targetType: "BOOK",
      targetValue: "1",
    };
  });

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function createPromotion(event) {
    event.preventDefault();
    const targets = form.targetValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((targetValue) => ({ targetType: form.targetType, targetValue }));
    run(async () => {
      await api("admin/promotions", "POST", {
        name: form.name.trim(),
        description: form.description.trim(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        startAt: new Date(form.startAt).toISOString(),
        endAt: new Date(form.endAt).toISOString(),
        priority: Number(form.priority) || 0,
        usageLimit: form.usageLimit.trim() ? Number(form.usageLimit) : null,
        targets,
      });
      setForm((current) => ({ ...current, name: "", description: "" }));
      return "Đã tạo chiến dịch khuyến mãi ở trạng thái Nháp.";
    }, promotions.reload);
  }

  function toggleStatus(item) {
    const action = item.status === "ACTIVE" ? "pause" : "activate";
    run(async () => {
      await api(`admin/promotions/${item.id}/${action}`, "POST");
      return action === "activate"
        ? `Đã kích hoạt "${item.name}".`
        : `Đã tạm dừng "${item.name}".`;
    }, promotions.reload);
  }

  const list = promotions.data ?? [];

  return (
    <section className="portal-section portal-promotions" aria-label="Quản lý khuyến mãi" style={{ display: "grid", gap: 16 }}>
      <ResourceError resource={promotions} />
      {error && <p role="alert" className="alert">{error}</p>}
      {msg && <p role="status" className="notice">{msg}</p>}

      <section className="portal-card">
        <h2>Tạo chiến dịch khuyến mãi</h2>
        <form onSubmit={createPromotion} className="portal-form" style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <label>
              Tên chiến dịch
              <input value={form.name} onChange={(e) => { clear(); updateField("name", e.target.value); }} maxLength={150} required />
            </label>
            <label>
              Loại giảm giá
              <select value={form.discountType} onChange={(e) => updateField("discountType", e.target.value)}>
                <option value="PERCENT">Phần trăm (%)</option>
                <option value="FIXED_AMOUNT">Số tiền cố định (đ)</option>
              </select>
            </label>
            <label>
              Giá trị giảm
              <input type="number" step="any" min="1" value={form.discountValue} onChange={(e) => updateField("discountValue", e.target.value)} required />
            </label>
            <label>
              Độ ưu tiên (0–1000)
              <input type="number" min="0" max="1000" value={form.priority} onChange={(e) => updateField("priority", e.target.value)} required />
            </label>
            <label>
              Bắt đầu
              <input type="datetime-local" value={form.startAt} onChange={(e) => updateField("startAt", e.target.value)} required />
            </label>
            <label>
              Kết thúc
              <input type="datetime-local" value={form.endAt} onChange={(e) => updateField("endAt", e.target.value)} required />
            </label>
            <label>
              Giới hạn lượt (để trống = không giới hạn)
              <input type="number" min="1" max="1000000" value={form.usageLimit} onChange={(e) => updateField("usageLimit", e.target.value)} />
            </label>
            <label>
              Đối tượng áp dụng
              <select value={form.targetType} onChange={(e) => updateField("targetType", e.target.value)}>
                <option value="BOOK">Theo mã bộ truyện (ID)</option>
                <option value="GENRE">Theo thể loại</option>
                <option value="AUTHOR">Theo tác giả</option>
              </select>
            </label>
            <label>
              Giá trị đối tượng (phân cách dấu phẩy)
              <input value={form.targetValue} onChange={(e) => updateField("targetValue", e.target.value)} required />
            </label>
          </div>
          <label>
            Mô tả
            <input value={form.description} onChange={(e) => updateField("description", e.target.value)} maxLength={500} />
          </label>
          <div className="actions">
            <button className="primary" type="submit" disabled={busy}>Tạo chiến dịch</button>
          </div>
        </form>
      </section>

      <section className="portal-card">
        <div className="portal-card-head">
          <h2>Danh sách chiến dịch ({list.length})</h2>
          <button type="button" onClick={promotions.reload} disabled={promotions.loading}>
            <Icon name="refresh" size={16} /> Làm mới
          </button>
        </div>
        {!list.length ? <ListState resource={promotions}>Chưa có chiến dịch khuyến mãi nào.</ListState> : (
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên chiến dịch</th>
                  <th>Mức giảm</th>
                  <th>Trạng thái</th>
                  <th>Lượt dùng</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.map((item) => (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td>
                      <strong>{item.name}</strong>
                      {item.description && <div><small>{item.description}</small></div>}
                    </td>
                    <td>{item.discountType === "PERCENT" ? `${item.discountValue}%` : `${item.discountValue} đ`}</td>
                    <td><span className="badge">{item.effectiveStatus}</span></td>
                    <td>{item.usedCount}{item.usageLimit != null ? ` / ${item.usageLimit}` : ""}</td>
                    <td>
                      <button type="button" disabled={busy} onClick={() => toggleStatus(item)}>
                        {item.status === "ACTIVE" ? "Tạm dừng" : "Kích hoạt"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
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
      {(users.loading || catalog.loading || settings.loading) && <p className="loading-state" role="status">Đang tải số liệu hệ thống…</p>}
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
      {activeTab === "stock-logs" && (
        <section className="portal-section portal-stock-logs" aria-label="Nhật ký kho">
          <StockLogsPanel key={adminId} />
        </section>
      )}
      {activeTab === "promotions" && <PromotionManagement key={adminId} />}
      {activeTab === "vouchers" && <VoucherManagement key={adminId} />}
      {activeTab === "reconciliation" && (
        <section className="portal-section" aria-label="Đối soát thanh toán">
          <ReconciliationPanel key={adminId} isAdmin={true} />
        </section>
      )}
      {activeTab === "returns" && (
        <section className="portal-section" aria-label="Yêu cầu hoàn trả">
          <ReturnsPanel key={adminId} />
        </section>
      )}
      {activeTab === "business-ai" && (
        <section className="portal-section" aria-label="Trợ lý kinh doanh">
          <BusinessAssistantPanel key={adminId} />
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
