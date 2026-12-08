import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import Icon from "./Icon";

export default function AuthDialog({ mode, message, onClose, onSwitch, onSuccess }) {
  const dialog = useRef(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";
  const title = registering ? "Đăng ký" : "Đăng nhập";

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);
    try {
      onSuccess(await api("auth/" + mode, "POST", data));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog className="auth-dialog" ref={dialog} onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }} aria-labelledby="auth-title">
      <button className="icon-button dialog-close" type="button" aria-label="Đóng" disabled={busy} onClick={onClose}>
        <Icon name="close" />
      </button>
      <div className="auth-intro">
        <span className="brand-mark"><Icon name="book" size={24} /></span>
        <h2 id="auth-title">{title}</h2>
      </div>
      {message && <p className="inline-error">{message}</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      <form className="auth-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          {registering && (
            <label>
              Tên hiển thị
              <input name="displayName" autoComplete="name" maxLength="100" required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="username" maxLength="254" required />
          </label>
          <label>
            Mật khẩu
            <input
              name="password"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 12 : undefined}
              maxLength="72"
              required
            />
          </label>
          {registering && <p className="field-hint">Dùng ít nhất 12 ký tự cho mật khẩu.</p>}
          <button className="primary">{busy ? "Đang xử lý…" : title} <Icon name="arrow" size={18} /></button>
        </fieldset>
      </form>
      <button className="text-button auth-switch" type="button" disabled={busy} onClick={() => onSwitch(registering ? "login" : "register")}>
        {registering ? "Đã có tài khoản" : "Tạo tài khoản mới"} <Icon name="external" size={15} />
      </button>
    </dialog>
  );
}
