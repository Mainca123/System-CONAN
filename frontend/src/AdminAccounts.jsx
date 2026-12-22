import React, { useState } from "react";
import { api } from "./api";
import { useResource } from "./useResource";
import { StatusBadge, usePortalList, usePortalRoute } from "./PortalCommon";
import { labelFor } from "./portalLabels";
import { AdminForm, AdminList, ChildHeader, CopyValue, Details, Options, RecordView, matches, useAdminAction } from "./Admin";

const roles = ["customer", "staff", "admin"];
const status = row => row.active ? "Đang hoạt động" : "Đã khóa";
const badge = row => <StatusBadge tone={row.active ? "success" : "danger"}>{status(row)}</StatusBadge>;
const accountPath = id => "admin/users/" + encodeURIComponent(id);

function AccountDetail({ row, self, reload }) {
  const { go } = usePortalRoute();
  const { busy, feedback, ask } = useAdminAction();
  const toggle = row.active ? "Khóa tài khoản" : "Mở khóa tài khoản";
  return <>
    <ChildHeader title="Chi tiết tài khoản" />
    <section className="portal-card">
      <Details fields={{
        "Tên hiển thị": row.displayName, "Địa chỉ email": row.email,
        "Mã tài khoản": <CopyValue label="Sao chép mã tài khoản" value={row.id} />,
        "Vai trò": labelFor("role", row.role), "Trạng thái": badge(row),
      }} />
      {self && <p className="field-hint">Đây là tài khoản của bạn. Bạn không thể tự khóa tài khoản hoặc thay đổi vai trò của mình.</p>}
      <div className="admin-actions">
        <button className="primary" disabled={busy} onClick={() => go({ view: "edit", id: row.id })}>Chỉnh sửa</button>
        <button disabled={busy} onClick={() => go({ view: "reset", id: row.id })}>Đặt lại mật khẩu</button>
        <button disabled={self || busy} className={row.active ? "danger" : ""} onClick={() => ask({
          title: toggle + "?", confirmLabel: toggle, danger: row.active,
          message: row.email + (row.active ? " sẽ bị đăng xuất trên mọi thiết bị và không thể đăng nhập." : " có thể đăng nhập trở lại."),
          write: async () => {
            await api(accountPath(row.id), "PATCH", { active: !row.active });
            return { message: row.active ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.", reload };
          },
        })}>{toggle}</button>
      </div>
      {feedback}
    </section>
  </>;
}

function AccountForm({ row, self, reload, updateIdentity }) {
  const { view } = usePortalRoute();
  const [visible, setVisible] = useState(false);
  const create = view === "create", reset = view === "reset";
  const title = create ? "Tạo tài khoản" : reset ? "Đặt lại mật khẩu" : "Chỉnh sửa tài khoản";
  async function save({ displayName, email, role, password, confirmation }) {
    if (!reset && !displayName.trim()) throw new Error("Vui lòng nhập tên hiển thị.");
    if (reset || create) {
      if (!password.trim() || password.includes("\0") || [...password].length < 8 || new TextEncoder().encode(password).length > 72) {
        throw new Error("Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8.");
      }
      if (password !== confirmation) throw new Error("Mật khẩu xác nhận không khớp.");
    }
    let id = row?.id;
    if (create) {
      const account = await api("admin/users", "POST", { displayName: displayName.trim(), email: email.trim(), role, password });
      id = account.id;
    } else if (reset) {
      await api(accountPath(id) + "/reset-password", "POST", { newPassword: password });
      if (self) updateIdentity(null);
    } else {
      const patch = {};
      if (displayName.trim() !== row.displayName) patch.displayName = displayName.trim();
      if (!self && role !== row.role) patch.role = role;
      if (!Object.keys(patch).length) throw new Error("Bạn chưa thay đổi thông tin.");
      await api(accountPath(id), "PATCH", patch);
      if (self) updateIdentity({ ...row, ...patch });
    }
    return { target: { view: "detail", id }, reload,
      message: create ? "Đã tạo tài khoản cho " + displayName.trim() + "." : reset ? "Đã đặt lại mật khẩu." : "Đã cập nhật tài khoản." };
  }
  return <AdminForm title={title} description={row && row.displayName + " · " + row.email}
    submit={create ? title : reset ? "Xác nhận đặt lại mật khẩu" : "Lưu thay đổi"} save={save}>
    {!reset && <>
      <label>Địa chỉ email<input type="email" name="email" required readOnly={!create} defaultValue={row?.email} maxLength={254} /></label>
      <label>Tên hiển thị<input name="displayName" required maxLength={100} defaultValue={row?.displayName} /></label>
      <label>Vai trò<select name="role" disabled={self} defaultValue={row?.role || "customer"}><Options domain="role" values={roles} /></select></label>
      <p className="field-hint">{self ? "Bạn không thể tự thay đổi vai trò của mình." : create
        ? "Nhân viên có quyền vận hành nhà sách. Quản trị viên có thêm quyền quản lý hệ thống."
        : "Thay đổi vai trò sẽ đăng xuất tài khoản trên mọi thiết bị."}</p>
    </>}
    {(create || reset) && <>
      {reset && <p>{self ? "Bạn sẽ được đăng xuất sau khi đặt lại mật khẩu." : "Thao tác này sẽ đăng xuất tài khoản trên mọi thiết bị."}</p>}
      <label>{reset ? "Mật khẩu mới" : "Mật khẩu"}<input name="password" type={visible ? "text" : "password"} autoComplete="new-password" required /></label>
      <label>{reset ? "Xác nhận mật khẩu mới" : "Xác nhận mật khẩu"}<input name="confirmation" type={visible ? "text" : "password"} autoComplete="new-password" required /></label>
      <p className="field-hint">Ít nhất 8 ký tự, tối đa 72 byte. Ký tự có dấu có thể chiếm nhiều byte.</p>
      <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Ẩn" : "Hiện"} mật khẩu</button>
    </>}
  </AdminForm>;
}

export default function Accounts({ user, updateIdentity }) {
  const { view, userId } = usePortalRoute();
  const users = useResource("admin/users", 0, userId);
  const list = usePortalList("accounts");
  const { role, state } = list.filters;
  if (view === "list") return <AdminList title="Tài khoản" create="Tạo tài khoản" edit
    resource={users} list={list} search="Tìm theo tên hoặc email"
    filters={[["role", "Vai trò", "role", roles], ["state", "Trạng thái", null, ["Đang hoạt động", "Đã khóa"]]]}
    rows={(users.data || []).filter(row => matches(list.query, row.displayName, row.email)
      && (!role || row.role === role) && (!state || status(row) === state))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, "vi") || String(a.id).localeCompare(String(b.id)))}
    columns={{
      "Tên hiển thị": row => <strong>{row.displayName}{row.id === user.id && " (Bạn)"}</strong>,
      "Địa chỉ email": row => row.email, "Vai trò": row => labelFor("role", row.role), "Trạng thái": badge,
    }} />;
  return <RecordView resource={users}>{row => view === "detail"
    ? <AccountDetail row={row} self={row.id === user.id} reload={users.reload} />
    : <AccountForm row={row} self={row?.id === user.id} updateIdentity={updateIdentity} reload={users.reload} />}
  </RecordView>;
}
