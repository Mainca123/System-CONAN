import React, { useEffect, useRef, useState } from "react";
import AddressFields, { addressDraft, addressPayload } from "./AddressFields";
import BookCover from "./BookCover";
import Icon from "./Icon";
import { api, money, saved, saveLocal, sessionVersion } from "./api";
import { cartLimit, maxCartQuantity } from "./cartConstants";
import { useResource } from "./useResource";

export { cartLimit, maxCartQuantity };
const checkoutStorage = "conan-checkout";
const emptyDraft = {};
const paymentOptions = [
  {
    value: "COD",
    label: "Thanh toán khi nhận hàng (COD)",
    help: "Đặt hàng ngay, thanh toán tiền mặt khi nhận sách.",
  },
  {
    value: "ONLINE",
    label: "Thanh toán trực tuyến (Mã QR chuyển khoản)",
    help: "Hệ thống tạo mã QR chuyển khoản kèm số tiền và nội dung đơn ngay sau khi đặt.",
  },
];
const outOfStock = "Một số tập không đủ hàng. Hãy cập nhật tồn kho, giảm số lượng hoặc xóa tập đã hết rồi thử lại.";

const checkoutSteps = [
  ["cart-items", "Giỏ hàng"],
  ["shipping", "Giao hàng & Voucher"],
  ["payment", "Thanh toán"],
];

function CheckoutSteps({ current, signedIn }) {
  return (
    <ol className="checkout-steps" aria-label="Các bước đặt hàng">
      {checkoutSteps.map(([id, title], index) => {
        const label = <><span>{index + 1}</span>{title}</>;
        return (
          <li key={id} aria-current={current === index ? "step" : undefined}>
            {index === 2 && !signedIn ? <span>{label}</span> : (
              <a href={`#${id}`} onClick={(event) => {
                event.preventDefault();
                const section = document.getElementById(id);
                section.focus({ preventScroll: true });
                section.scrollIntoView({ block: "start" });
              }}>{label}</a>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function checkoutSignature(fingerprint) {
  if (!crypto.subtle) return null;
  try {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint));
    return toHex(new Uint8Array(hash));
  } catch {
    return null;
  }
}

function useCartStock(bookIds, active, revision) {
  const [stock, setStock] = useState(new Map());

  useEffect(() => {
    if (!active || !bookIds) return;
    let current = true;
    for (const id of bookIds.split(",")) {
      function update(variants) {
        if (current) setStock((previous) => new Map(previous).set(Number(id), variants));
      }
      api(`catalog/${id}`).then(
        (book) => { if (Array.isArray(book?.variants)) update(book.variants); },
        (error) => { if (error.status === 404) update([]); },
      );
    }
    return () => { current = false; };
  }, [active, bookIds, revision]);

  return stock;
}

export default function Cart({ active, items, books, setItems, user, signIn, onComplete, onShop }) {
  const { data: profile, error: profileError, reload: reloadProfile } = useResource(
    active && user && items.length ? "accounts/me" : null, 0, user?.id,
  );
  const [draft, setDraft] = useState(null);
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [stockRevision, setStockRevision] = useState(0);
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherPreview, setVoucherPreview] = useState(null);
  const [voucherBusy, setVoucherBusy] = useState(false);
  const submitting = useRef(false);
  const lastAttempt = useRef(null);
  const shipping = draft?.owner === user?.id ? draft?.fields ?? emptyDraft : emptyDraft;
  const address = shipping.address ?? addressDraft(profile);
  const recipient = shipping.recipient ?? profile?.displayName ?? user?.displayName ?? "";
  const phone = shipping.phone ?? profile?.phone ?? "";
  const payment = shipping.payment ?? "COD";
  const error = failure?.owner === user?.id ? failure?.message : "";
  const cartBooks = items.map((item) =>
    books.find((book) => item.bookId ? book.id === item.bookId : book.title === item.title) ?? item,
  );
  const bookIds = [...new Set(items.map((item, index) => item.bookId ?? cartBooks[index].id).filter((id) => Number.isSafeInteger(id) && id > 0))]
    .sort().join(",");
  const stock = useCartStock(bookIds, active, stockRevision);
  const lines = items.map((item, index) => {
    const book = cartBooks[index];
    const variants = stock.get(item.bookId ?? book.id);
    const variant = variants?.find(({ id }) => id === item.sku);
    const available = variants ? variant?.available ?? 0 : item.available;
    const max = Number.isFinite(available) ? Math.min(maxCartQuantity, Math.max(0, available)) : maxCartQuantity;
    return { item, book, max, price: variant?.price ?? item.price };
  });
  const total = lines.reduce((sum, { item, price }) => sum + item.qty * price, 0);
  const finalTotal = voucherPreview?.valid ? voucherPreview.finalTotal : total;
  const shortage = lines.some(({ item, max }) => item.qty > max);

  useEffect(() => {
    setVoucherPreview(null);
  }, [total]);

  async function previewVoucher(code) {
    if (!user || !items.length || voucherBusy) return;
    setVoucherBusy(true);
    try {
      const result = await api("vouchers/preview", "POST", {
        code: code ? code.trim() : null,
        items: items.map(({ sku, qty }) => ({ sku, qty })),
      });
      setVoucherPreview(result);
      if (result.valid && result.code) setVoucherInput(result.code);
    } catch (e) {
      setVoucherPreview({ valid: false, message: e.message });
    } finally {
      setVoucherBusy(false);
    }
  }

  function showError(message) {
    setFailure({ owner: user.id, message });
  }

  function edit(name, value) {
    setFailure(null);
    setDraft((previous) => ({
      owner: user.id,
      fields: { ...(previous?.owner === user.id ? previous.fields : {}), [name]: value },
    }));
  }

  function changeQuantity(item, value, max) {
    if (!max) return;
    setFailure(null);
    const qty = Math.max(1, Math.min(Math.trunc(Number(value)) || 1, max));
    setItems((previous) => previous.map((line) => line.sku === item.sku ? { ...line, qty } : line));
  }

  async function checkout(event) {
    event.preventDefault();
    if (user === undefined || submitting.current || !items.length) return;
    if (!user) {
      signIn();
      return;
    }

    const contact = new FormData(event.currentTarget);
    setFailure(null);
    submitting.current = true;
    setBusy(true);
    const storageKey = `${checkoutStorage}:${user.id}`;
    const session = sessionVersion();
    let key;
    function clearAttempt() {
      if (lastAttempt.current?.key === key) lastAttempt.current = null;
      if (saved(storageKey, {})?.key === key) saveLocal(storageKey);
    }
    try {
      if (items.length > cartLimit) {
        throw new Error(`Một đơn hàng có tối đa ${cartLimit} tập và phiên bản khác nhau.`);
      }
      const cleanRecipient = String(contact.get("recipient") ?? recipient).trim();
      const cleanPhone = String(contact.get("phone") ?? phone).trim();
      if (!cleanRecipient || cleanRecipient.length > 100) {
        throw new Error("Nhập tên người nhận, tối đa 100 ký tự.");
      }
      if (!/^[+0-9 ()-]{8,18}$/.test(cleanPhone) || cleanPhone.replace(/\D/g, "").length < 8) {
        throw new Error("Nhập số điện thoại hợp lệ có ít nhất 8 chữ số.");
      }
      const sortedItems = items.map(({ sku, qty }) => ({ sku, qty })).sort((a, b) => a.sku - b.sku);
      const basePayload = {
        recipient: cleanRecipient,
        phone: cleanPhone,
        payment,
        ...(payment === "ONLINE" ? { awaitPayment: true } : {}),
        ...addressPayload(address, true),
        items: sortedItems,
        ...(voucherPreview?.valid && voucherPreview.code ? { voucherCode: voucherPreview.code } : {}),
      };
      const snap = await api("orders/snapshot", "POST", sortedItems);
      if (session !== sessionVersion()) return;
      const payload = {
        ...basePayload,
        snapshotToken: snap?.token,
      };

      const fingerprint = JSON.stringify([user.id, basePayload]);
      const signature = await checkoutSignature(fingerprint);
      if (session !== sessionVersion()) return;
      const stored = saved(storageKey, {});
      const legacy = saved(checkoutStorage, {});
      key = (lastAttempt.current?.fingerprint === fingerprint && lastAttempt.current.key)
        || (signature && stored.signature === signature && stored.key)
        || (legacy.fingerprint === fingerprint && legacy.key);
      // A retry may be replaying an order that already used the last units in stock.
      if (!key && shortage) throw new Error(outOfStock);
      key ||= toHex(crypto.getRandomValues(new Uint8Array(16)));
      lastAttempt.current = { fingerprint, key };
      if (signature) saveLocal(storageKey, { signature, key });
      if (legacy.fingerprint === fingerprint) saveLocal(checkoutStorage);

      const order = await api("orders", "POST", payload, { "Idempotency-Key": key });
      if (order?.status === "OUT_OF_STOCK") {
        clearAttempt();
        setStockRevision((value) => value + 1);
        showError(outOfStock);
        return;
      }
      if (["PAYMENT_FAILED", "EXPIRED", "RELEASING"].includes(order?.status)) {
        clearAttempt();
        showError("Đơn hàng chưa được xác nhận. Vui lòng thử lại.");
        return;
      }
      if (typeof order?.id !== "string" || !order.id || !Array.isArray(order.items) || (order.owner && order.owner !== user.id)) {
        throw new Error("Chưa nhận được thông tin đơn hàng. Vui lòng thử lại.");
      }
      clearAttempt();
      setDraft((current) => current?.owner === user.id ? null : current);
      onComplete(order, user.id);
    } catch (e) {
      if (e.status === 409 && key) clearAttempt();
      if (e.status !== 401) showError(e.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!active) return null;
  return (
    <section className="cart-page">
      <div className="page-heading"><h1>Giỏ hàng</h1></div>
      {!!items.length && <CheckoutSteps current={user ? step : 0} signedIn={!!user} />}
      {!items.length ? (
        <div className="panel empty-state">
          <span className="surface-icon"><Icon name="bag" size={26} /></span>
          <h2>Giỏ hàng đang trống</h2>
          <button className="primary" onClick={onShop}>Khám phá kệ truyện <Icon name="arrow" size={18} /></button>
        </div>
      ) : (
        <div className="checkout-layout">
          <section id="cart-items" tabIndex={-1} onFocus={() => setStep(0)} className="panel cart-items" aria-label="Sản phẩm trong giỏ">
            <h2>Sản phẩm</h2>
            {lines.map(({ item, book, max, price }) => (
              <div className="cart-line" key={item.sku}>
                <BookCover book={book} size="mini" />
                <div className="cart-line-info">
                  <strong>{item.title}</strong>
                  <p>Tập {item.volume} · {item.edition}</p>
                  <span>{money(price)}</span>
                  {item.qty > max && <p className="cart-stock-note">
                    {max ? `Chỉ còn ${max} cuốn có thể đặt.` : "Tập này đã hết hàng."}
                  </p>}
                </div>
                <div className="cart-line-actions">
                  <label>
                    Số lượng
                    <input type="number" min="1" max={Math.max(1, max)} value={item.qty}
                      disabled={busy || !max} onChange={(event) => changeQuantity(item, event.target.value, max)} />
                  </label>
                  <button className="icon-button remove-item" aria-label={`Xóa ${item.title}`} disabled={busy}
                    onClick={() => {
                      setFailure(null);
                      setItems((previous) => previous.filter((line) => line.sku !== item.sku));
                    }}>
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </div>
            ))}
            {(shortage || error === outOfStock) && <button type="button" className="stock-refresh" disabled={busy}
              onClick={() => setStockRevision((value) => value + 1)}>
              <Icon name="refresh" size={17} /> Cập nhật tồn kho
            </button>}
            <div className="checkout-total">
              <span>Tạm tính</span><strong>{money(total)}</strong>
            </div>
          </section>
          <form className="panel checkout-form" id="shipping" tabIndex={-1}
            onFocus={(event) => setStep(event.target.closest("#payment, .checkout-submit") ? 2 : 1)}
            onSubmit={checkout} aria-busy={busy}>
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
                      <input name="recipient" value={recipient} onChange={(event) => edit("recipient", event.target.value)}
                        required maxLength="100" autoComplete="shipping name" />
                    </label>
                    <label>
                      Điện thoại
                      <input name="phone" type="tel" value={phone} onChange={(event) => edit("phone", event.target.value)}
                        required maxLength="18" autoComplete="shipping tel" />
                    </label>
                  </div>
                  <AddressFields value={address} required onChange={(value) => edit("address", value)} />
                  {shipping.address && (profile?.address || profile?.addressDetails) && (
                    <button type="button" onClick={() => edit("address", undefined)}>Dùng địa chỉ trong hồ sơ</button>
                  )}
                  <fieldset className="payment-options">
                    <legend>Mã giảm giá (Voucher)</legend>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <input
                        aria-label="Mã giảm giá"
                        placeholder="Nhập mã voucher…"
                        value={voucherInput}
                        onChange={(e) => { setVoucherInput(e.target.value); setVoucherPreview(null); }}
                        maxLength={50}
                        style={{ flex: "1 1 160px" }}
                      />
                      <button type="button" disabled={voucherBusy || !voucherInput.trim()} onClick={() => previewVoucher(voucherInput)}>
                        Áp dụng
                      </button>
                      <button type="button" disabled={voucherBusy} onClick={() => previewVoucher("")}>
                        Tự chọn tốt nhất
                      </button>
                    </div>
                    {voucherPreview && (
                      <p className={voucherPreview.valid ? "success-note" : "inline-error"} style={{ marginTop: 6 }}>
                        {voucherPreview.valid
                          ? `Áp dụng ${voucherPreview.code}: giảm ${money(voucherPreview.discount)} → Còn ${money(voucherPreview.finalTotal)}`
                          : voucherPreview.message}
                      </p>
                    )}
                  </fieldset>
                  <fieldset className="payment-options" id="payment" tabIndex={-1}>
                    <legend>Thanh toán</legend>
                    {paymentOptions.map(({ value, label, help }) => (
                      <label key={value} className="payment-option">
                        <input type="radio" name="payment" value={value} checked={payment === value}
                          aria-labelledby={`payment-label-${value}`} aria-describedby={`payment-help-${value}`} onChange={() => edit("payment", value)} />
                        <span><span id={`payment-label-${value}`}>{label}</span><small id={`payment-help-${value}`}>{help}</small></span>
                      </label>
                    ))}
                  </fieldset>
                  {payment === "ONLINE" && finalTotal > 0 && (
                    <p className="notice" role="status">
                      Sau khi bấm <strong>Đặt hàng</strong>, đơn hàng sẽ được giữ kho trong 15 phút kèm mã QR VietQR để bạn thanh toán.
                    </p>
                  )}
                </>
              )}
              <button className="primary checkout-submit" disabled={busy}>
                {user
                  ? (busy ? "Đang đặt hàng…" : "Đặt hàng")
                  : "Đăng nhập để đặt hàng"} <Icon name="arrow" size={19} />
              </button>
            </fieldset>
          </form>
        </div>
      )}
    </section>
  );
}
