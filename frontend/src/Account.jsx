import React, { useEffect, useState } from "react";
import { api } from "./api";
import AddressFields, { addressDraft, addressPayload } from "./AddressFields";
import Icon from "./Icon";
import { useToast } from "./Toast";
import { useResource } from "./useResource";

export default function Account({ user }) {
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [shippingAddress, setShippingAddress] = useState(null);
  const notify = useToast();
  const { data: wallet = [], loading: walletLoading, error: walletError, reload: reloadWallet } = useResource("vouchers/wallet");
  const [claiming, setClaiming] = useState(false);
  const [claimCode, setClaimCode] = useState("");
  const [voucherMsg, setVoucherMsg] = useState("");
  const [tab, setTab] = useState("profile");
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

  async function claimVoucher(code) {
    if (claiming || !code.trim()) return;
    setClaiming(true);
    setVoucherMsg("");
    try {
      const claimed = await api(`vouchers/claim/${encodeURIComponent(code.trim())}`, "POST");
      notify(`Đã lưu mã ${claimed.code} vào ví.`);
      setClaimCode("");
      reloadWallet();
    } catch (e) {
      setVoucherMsg(e.message);
    } finally {
      setClaiming(false);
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
      notify("Đã lưu hồ sơ.", { announcedInline: true });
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
        <div className="filters" role="tablist" aria-label="Mục tài khoản" onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const profileFirst = event.key === "Home" || (event.key !== "End" && tab === "vouchers");
          const target = profileFirst ? "profile" : "vouchers";
          setTab(target);
          document.getElementById(`tab-${target}`).focus();
        }}>
          <button type="button" role="tab" id="tab-profile" aria-controls="profile-panel" aria-selected={tab === "profile"} tabIndex={tab === "profile" ? 0 : -1}
            className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}>
            Hồ sơ cá nhân
          </button>
          <button type="button" role="tab" id="tab-vouchers" aria-controls="vouchers-panel" aria-selected={tab === "vouchers"} tabIndex={tab === "vouchers" ? 0 : -1}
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
          <div role="tabpanel" id="profile-panel" aria-labelledby="tab-profile" hidden={tab !== "profile"}>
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
          <section role="tabpanel" id="vouchers-panel" aria-labelledby="tab-vouchers" className="panel" hidden={tab !== "vouchers"}>
            <h2>Ví Voucher</h2>
            <form className="voucher-claim" onSubmit={(event) => { event.preventDefault(); claimVoucher(claimCode); }}>
              <input
                aria-label="Nhập mã voucher để lưu"
                placeholder="Nhập mã voucher…"
                value={claimCode}
                onChange={(e) => setClaimCode(e.target.value)}
                maxLength={50}
              />
              <button type="submit" disabled={claiming || !claimCode.trim()}>
                Lưu mã
              </button>
            </form>
            {voucherMsg && <p role="alert" className="alert">{voucherMsg}</p>}
            {walletError && <p role="alert" className="alert">{walletError.message} <button onClick={reloadWallet}>Thử lại</button></p>}
            {walletLoading && <p role="status" className="loading-state">Đang tải ví voucher…</p>}
            {!walletError && !walletLoading && !wallet.length && <p className="empty-hint">Chưa có mã giảm giá khả dụng. Nhập mã để lưu vào ví.</p>}
            {!!wallet.length && (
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
                      <button type="button" disabled={claiming} onClick={() => claimVoucher(v.code)}>Lưu</button>
                    ) : (
                      <span className="badge">Công khai</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
