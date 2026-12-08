import React, { useRef, useState } from "react";
import AddressFields, { addressDraft, addressPayload } from "./AddressFields";
import BookCover from "./BookCover";
import Icon from "./Icon";
import { api, money, saved } from "./api";
import { useResource } from "./useResource";

export const cartLimit = 60;
const checkoutStorage = "conan-checkout";
const emptyDraft = {};

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function checkoutSignature(fingerprint) {
  if (!crypto.subtle) return null;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint));
  return toHex(new Uint8Array(hash));
}

export default function Cart({ active, items, books, setItems, user, signIn, onComplete, onShop }) {
  const { data: profile, error: profileError, reload: reloadProfile } = useResource(
    active && user ? "accounts/me" : null, 0, user?.id,
  );
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const lastAttempt = useRef(null);
  const shipping = draft?.owner === user?.id ? draft?.fields ?? emptyDraft : emptyDraft;
  const address = shipping.address ?? addressDraft(profile);
  const total = items.reduce((sum, item) => sum + item.qty * item.price, 0);

  function edit(name, value) {
    setDraft((previous) => ({
      owner: user.id,
      fields: { ...(previous?.owner === user.id ? previous.fields : {}), [name]: value },
    }));
  }

  function changeQuantity(item, value) {
    const qty = Math.max(1, Math.min(Math.trunc(Number(value)) || 1, 99, item.available));
    setItems((previous) => previous.map((line) => line.sku === item.sku ? { ...line, qty } : line));
  }

  async function checkout(event) {
    event.preventDefault();
    if (user === undefined || submitting.current || !items.length) return;
    if (!user) {
      signIn();
      return;
    }

    setError("");
    if (items.length > cartLimit) {
      setError(`Một đơn hàng có tối đa ${cartLimit} tập và phiên bản khác nhau.`);
      return;
    }
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const payload = {
      ...data,
      ...addressPayload(address),
      items: items.map(({ sku, qty }) => ({ sku, qty })),
    };
    submitting.current = true;
    setBusy(true);
    try {
      const storageKey = `${checkoutStorage}:${user.id}`;
      const fingerprint = JSON.stringify([user.id, payload]);
      const signature = await checkoutSignature(fingerprint);
      const stored = saved(storageKey, {});
      const legacy = saved(checkoutStorage, {});
      const key = (lastAttempt.current?.fingerprint === fingerprint && lastAttempt.current.key)
        || (signature && stored.signature === signature && stored.key)
        || (legacy.fingerprint === fingerprint && legacy.key)
        || toHex(crypto.getRandomValues(new Uint8Array(16)));
      lastAttempt.current = { fingerprint, key };
      if (signature) localStorage.setItem(storageKey, JSON.stringify({ signature, key }));
      if (legacy.fingerprint === fingerprint) localStorage.removeItem(checkoutStorage);

      const order = await api("orders", "POST", payload, { "Idempotency-Key": key });
      lastAttempt.current = null;
      if (saved(storageKey, {}).key === key) localStorage.removeItem(storageKey);
      if (order.status === "OUT_OF_STOCK" || order.status === "PAYMENT_FAILED") {
        setError(order.status === "PAYMENT_FAILED"
          ? "Thanh toán thất bại. Bạn có thể đổi phương thức và thử lại."
          : "Một số tập đã hết hàng. Hãy giảm số lượng hoặc bỏ tập đã hết rồi đặt lại.");
        return;
      }
      setDraft((current) => current?.owner === user.id ? null : current);
      onComplete(order);
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!active) return null;
  return (
    <section className="cart-page">
      <div className="page-heading"><h1>Giỏ hàng</h1></div>
      {!items.length ? (
        <div className="panel empty-state">
          <span className="surface-icon"><Icon name="bag" size={26} /></span>
          <h2>Giỏ hàng đang trống</h2>
          <button className="primary" onClick={onShop}>Khám phá kệ truyện <Icon name="arrow" size={18} /></button>
        </div>
      ) : (
        <div className="checkout-layout">
          <section className="panel cart-items" aria-label="Sản phẩm trong giỏ">
            <h2>Sản phẩm</h2>
            {items.map((item) => {
              const book = books.find((entry) => item.bookId ? entry.id === item.bookId : entry.title === item.title) ?? item;
              return (
                <div className="cart-line" key={item.sku}>
                  <BookCover book={book} size="mini" />
                  <div className="cart-line-info">
                    <strong>{item.title}</strong>
                    <p>Tập {item.volume} · {item.edition}</p>
                    <span>{money(item.price)}</span>
                  </div>
                  <div className="cart-line-actions">
                    <label>
                      Số lượng
                      <input type="number" min="1" max={Math.min(99, item.available)} value={item.qty}
                        disabled={busy} onChange={(event) => changeQuantity(item, event.target.value)} />
                    </label>
                    <button className="icon-button remove-item" aria-label={`Xóa ${item.title}`} disabled={busy}
                      onClick={() => setItems((previous) => previous.filter((line) => line.sku !== item.sku))}>
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
            <div className="checkout-total">
              <span>Tạm tính</span><strong>{money(total)}</strong>
            </div>
          </section>
          <form className="panel checkout-form" onSubmit={checkout} aria-busy={busy}>
            <h2 className="section-title"><Icon name="location" size={25} /> Giao hàng</h2>
            {error && <p role="alert" className="alert">{error}</p>}
            <fieldset disabled={busy || user === undefined}>
              {user && (
                <>
                  {profileError && <p className="inline-error">
                    Chưa tải được thông tin giao hàng đã lưu.{" "}
                    <button type="button" onClick={reloadProfile}>Tải lại hồ sơ</button>
                  </p>}
                  <div className="contact-fields">
                    <label>
                      Người nhận
                      <input name="recipient" value={shipping.recipient ?? profile?.displayName ?? ""}
                        onChange={(event) => edit("recipient", event.target.value)} required maxLength="100" autoComplete="shipping name" />
                    </label>
                    <label>
                      Điện thoại
                      <input name="phone" type="tel" value={shipping.phone ?? profile?.phone ?? ""}
                        onChange={(event) => edit("phone", event.target.value)} required minLength="8" maxLength="18" autoComplete="shipping tel" />
                    </label>
                  </div>
                  <AddressFields value={address} required onChange={(value) => edit("address", value)} />
                  {shipping.address && profile?.address && (
                    <button type="button" onClick={() => edit("address", undefined)}>Dùng địa chỉ trong hồ sơ</button>
                  )}
                  <label className="payment-field">
                    Thanh toán
                    <select name="payment" value={shipping.payment ?? "COD"} onChange={(event) => edit("payment", event.target.value)}>
                      <option value="COD">Khi nhận hàng (COD)</option>
                      <option value="SIM_OK">Mô phỏng thành công</option>
                      <option value="SIM_FAIL">Mô phỏng thất bại</option>
                    </select>
                  </label>
                </>
              )}
              <button className="primary checkout-submit" disabled={busy}>
                {user ? (busy ? "Đang đặt hàng…" : "Đặt hàng") : "Đăng nhập để đặt hàng"} <Icon name="arrow" size={19} />
              </button>
            </fieldset>
          </form>
        </div>
      )}
    </section>
  );
}
