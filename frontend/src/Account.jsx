import React, { useEffect, useState } from "react";
import { api } from "./api";
import AddressFields, { addressDraft, addressPayload } from "./AddressFields";
import Icon from "./Icon";

export default function Account({ user }) {
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [shippingAddress, setShippingAddress] = useState(null);
  const shipping = shippingAddress ?? addressDraft(profile);

  async function load() {
    setError("");
    try {
      setProfile(await api("accounts/me"));
      setShippingAddress(null);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(event) {
    event.preventDefault();
    const contact = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      setProfile(await api("accounts/me", "PUT", { ...contact, ...addressPayload(shipping) }));
      setShippingAddress(null);
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function change(event) {
    const { name, value } = event.currentTarget;
    setProfile((current) => ({ ...current, [name]: value }));
    setSaved(false);
  }

  return (
    <section className="profile">
      <div className="page-heading"><h1>Tài khoản</h1></div>
      <div className="profile-layout">
        <aside className="panel profile-identity">
          <span className="surface-icon"><Icon name="user" size={28} /></span>
          <h2>{profile?.displayName || user.displayName}</h2>
          <dl className="account-identity"><dt>Email đăng nhập</dt><dd>{user.email}</dd></dl>
        </aside>
        <div>
          {error && <p role="alert" className="alert">{error}</p>}
          {profile ? (
            <form className="panel profile-form" onSubmit={save}>
              <fieldset disabled={busy}>
                <h2>Thông tin liên hệ</h2>
                <div className="contact-fields">
                  <label>
                    Tên hiển thị
                    <input name="displayName" value={profile.displayName} onChange={change}
                      autoComplete="name" required maxLength={100} />
                  </label>
                  <label>
                    Điện thoại
                    <input name="phone" type="tel" value={profile.phone} onChange={change}
                      autoComplete="tel" maxLength={18} />
                  </label>
                </div>
                <section className="profile-address">
                  <h2 className="section-title"><Icon name="location" size={23} /> Địa chỉ giao hàng</h2>
                  <AddressFields value={shipping} onChange={(value) => {
                    setShippingAddress(value);
                    setSaved(false);
                  }} />
                </section>
                <button className="primary">{busy ? "Đang lưu…" : "Lưu hồ sơ"}</button>
              </fieldset>
              {saved && <p role="status" className="success-note"><Icon name="check" size={18} /> Đã lưu hồ sơ.</p>}
            </form>
          ) : error ? (
            <button onClick={load}>Tải lại hồ sơ</button>
          ) : (
            <p role="status" className="loading-state">Đang tải hồ sơ…</p>
          )}
        </div>
      </div>
    </section>
  );
}
