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
  const [wallet, setWallet] = useState([]);
  const [claimCode, setClaimCode] = useState("");
  const [voucherMsg, setVoucherMsg] = useState("");
  const [tab, setTab] = useState("profile");
  const shipping = shippingAddress ?? addressDraft(profile);

  async function load() {
    setError("");
    try {
      const [me, list] = await Promise.all([
        api("accounts/me"),
        api("vouchers/wallet").catch(() => []),
      ]);
      setProfile(me);
      setWallet(Array.isArray(list) ? list : []);
      setShippingAddress(null);
    } catch (e) {
      setError(e.message);
    }
  }

  async function claimVoucher(code) {
    if (!code.trim()) return;
    setVoucherMsg("");
    try {
      const claimed = await api(`vouchers/claim/${encodeURIComponent(code.trim())}`, "POST");
      setVoucherMsg(`Đã lưu mã ${claimed.code} vào ví.`);
      setClaimCode("");
      const list = await api("vouchers/wallet");
      setWallet(Array.isArray(list) ? list : []);
    } catch (e) {
      setVoucherMsg(e.message);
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
      <div className="page-heading">
        <h1>Tài khoản</h1>
        <div className="filters" role="tablist" aria-label="Mục tài khoản">
          <button type="button" role="tab" aria-selected={tab === "profile"} aria-pressed={tab === "profile"}
            className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}>
            Hồ sơ cá nhân
          </button>
          <button type="button" role="tab" aria-selected={tab === "vouchers"} aria-pressed={tab === "vouchers"}
            className={tab === "vouchers" ? "active" : ""} onClick={() => setTab("vouchers")}>
            Ví Voucher ({wallet.length})
          </button>
        </div>
      </div>
      <div className="profile-layout">
        <aside className="panel profile-identity">
          <span className="surface-icon"><Icon name="user" size={28} /></span>
          <h2>{profile?.displayName || user.displayName}</h2>
          <dl className="account-identity"><dt>Email đăng nhập</dt><dd>{user.email}</dd></dl>
        </aside>
        <div>
          {tab === "profile" && (
            <>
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
            </>
          )}
          {tab === "vouchers" && (
            <section className="panel">
              <h2>Ví Voucher</h2>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <input
                  aria-label="Nhập mã voucher để lưu"
                  placeholder="Nhập mã voucher…"
                  value={claimCode}
                  onChange={(e) => setClaimCode(e.target.value)}
                  maxLength={50}
                />
                <button type="button" onClick={() => claimVoucher(claimCode)} disabled={!claimCode.trim()}>
                  Lưu mã
                </button>
              </div>
              {voucherMsg && <p role="status" className="notice">{voucherMsg}</p>}
              {!wallet.length ? <p>Chưa có mã giảm giá khả dụng.</p> : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
                  {wallet.map((v) => (
                    <li key={v.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span>
                        <strong>{v.code}</strong> · {v.discountType === "PERCENT" ? `${v.discountValue}%` : `${v.discountValue} đ`}
                        {v.applicableGenre ? ` (${v.applicableGenre})` : ""}
                        {" · "}Còn {v.quantity} lượt
                      </span>
                      {v.owned ? (
                        <span className="badge">Đã lưu</span>
                      ) : v.visibility === "CLAIM_REQUIRED" ? (
                        <button type="button" onClick={() => claimVoucher(v.code)}>Lưu</button>
                      ) : (
                        <span className="badge">Công khai</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
