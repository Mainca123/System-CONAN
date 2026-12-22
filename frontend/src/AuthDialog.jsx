import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import Icon from "./Icon";

function PasswordField({ label, name, autoComplete, minLength, maxLength = 72, required = true }) {
  const [visible, setVisible] = useState(false);
  return (
    <label>
      {label}
      <span className="password-field">
        <input
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          required={required}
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
    </label>
  );
}

export default function AuthDialog({ mode, message, onClose, onSwitch, onSuccess }) {
  const dialog = useRef(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const registering = mode === "register";
  const forgot = mode === "forgot";
  const resetting = mode === "reset";
  const title = registering
    ? "Đăng ký"
    : forgot
      ? "Quên mật khẩu"
      : resetting
        ? "Đặt lại mật khẩu"
        : "Đăng nhập";

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setInfo("");

    if (registering && data.password !== data.confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    if (resetting && data.newPassword !== data.confirmPassword) {
      setError("Mật khẩu mới xác nhận không khớp.");
      return;
    }

    setBusy(true);
    try {
      if (forgot) {
        const res = await api("auth/forgot-password", "POST", { email: data.email });
        setResetEmail(data.email.trim());
        setInfo(res.message);
        onSwitch("reset");
      } else if (resetting) {
        const res = await api("auth/reset-password", "POST", {
          email: data.email,
          code: data.code,
          newPassword: data.newPassword,
        });
        setInfo(res.message);
        onSwitch("login");
      } else {
        const { confirmPassword: _, ...payload } = data;
        const account = await api(registering ? "auth/register" : "auth/login", "POST", payload);
        const rejection = await onSuccess(account);
        if (typeof rejection === "string" && rejection) setError(rejection);
        else onClose();
      }
    } catch (e) {
      setError(e.message || String(e));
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
      {info && <p role="status" className="auth-notice">{info}</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      <form className="auth-form" key={mode} onSubmit={submit}>
        <fieldset disabled={busy}>
          {registering && (
            <label>
              Tên hiển thị
              <input name="displayName" autoComplete="name" maxLength="100" required />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              maxLength="254"
              defaultValue={resetting ? resetEmail : ""}
              required
            />
          </label>
          {resetting && (
            <label>
              Mã xác nhận (6 chữ số)
              <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="Ví dụ: 123456" required />
            </label>
          )}
          {!forgot && !resetting && (
            <PasswordField
              label="Mật khẩu"
              name="password"
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 8 : undefined}
            />
          )}
          {registering && (
            <PasswordField
              label="Xác nhận mật khẩu"
              name="confirmPassword"
              autoComplete="new-password"
              minLength={8}
            />
          )}
          {resetting && (
            <>
              <PasswordField
                label="Mật khẩu mới"
                name="newPassword"
                autoComplete="new-password"
                minLength={8}
              />
              <PasswordField
                label="Xác nhận mật khẩu mới"
                name="confirmPassword"
                autoComplete="new-password"
                minLength={8}
              />
            </>
          )}
          {(registering || resetting) && (
            <p className="field-hint">Dùng ít nhất 8 ký tự cho mật khẩu.</p>
          )}
          {forgot && (
            <p className="field-hint">Nhập email đã đăng ký để tạo mã đặt lại mật khẩu 6 số (hiệu lực 15 phút).</p>
          )}
          <button className="primary">
            {busy ? "Đang xử lý…" : forgot ? "Gửi mã xác nhận" : title} <Icon name="arrow" size={18} />
          </button>
        </fieldset>
      </form>
      <div className="auth-links">
        {mode === "login" && (
          <button className="text-button auth-switch" type="button" disabled={busy} onClick={() => { setError(""); setInfo(""); onSwitch("forgot"); }}>
            Quên mật khẩu?
          </button>
        )}
        {forgot && (
          <button className="text-button auth-switch" type="button" disabled={busy} onClick={() => { setError(""); onSwitch("reset"); }}>
            Đã có mã xác nhận? Đặt lại mật khẩu
          </button>
        )}
        <button className="text-button auth-switch" type="button" disabled={busy} onClick={() => { setError(""); onSwitch(mode === "login" ? "register" : "login"); }}>
          {mode === "login" ? "Tạo tài khoản mới" : "Quay lại đăng nhập"} <Icon name="external" size={15} />
        </button>
      </div>
    </dialog>
  );
}
