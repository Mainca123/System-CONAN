import React, { useRef, useState } from "react";
import QRCode from "qrcode";
import { api, money, status } from "./api";
import { useResource } from "./useResource";
import Icon from "./Icon";
import { useToast } from "./Toast";

const payments = {
  COD: "Thanh toán khi nhận hàng (COD)",
  ONLINE: "Chuyển khoản trực tuyến (QR)",
};

const orderDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const steps = ["CONFIRMED", "SHIPPED", "DELIVERED", "COMPLETED"];

const transferAccount = {
  bank: "MB Bank",
  bankId: "MB",
  bin: "970422",
  number: "0388886868",
  name: "NHA SACH CONAN",
};

function vietQrPayload(amount, transferCode) {
  // VietQR uses EMV tag-length-value fields and a CRC-16/CCITT-FALSE checksum.
  const field = (tag, value) => tag + String(value.length).padStart(2, "0") + value;
  const bankAccount = field("00", transferAccount.bin) + field("01", transferAccount.number);
  const beneficiary = field("00", "A000000727") + field("01", bankAccount) + field("02", "QRIBFTTA");
  const payload = field("00", "01") + field("01", "12") + field("38", beneficiary)
    + field("53", "704") + field("54", String(amount)) + field("58", "VN")
    + field("62", field("08", transferCode)) + "6304";
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return payload + crc.toString(16).padStart(4, "0").toUpperCase();
}

function OfflinePaymentQr({ amount, transferCode }) {
  const { size, data } = QRCode.create(vietQrPayload(amount, transferCode), { errorCorrectionLevel: "M" }).modules;
  const quietZone = 4;
  const dimension = size + 2 * quietZone;
  const path = [];
  for (let index = 0; index < data.length; index += 1) {
    if (!data[index]) continue;
    const x = index % size + quietZone;
    const y = Math.floor(index / size) + quietZone;
    path.push(`M${x} ${y}h1v1h-1z`);
  }
  return (
    <svg viewBox={`0 0 ${dimension} ${dimension}`} role="img" aria-label="Mã QR chuyển khoản"
      shapeRendering="crispEdges">
      <rect width={dimension} height={dimension} fill="white" />
      <path d={path.join("")} fill="black" />
    </svg>
  );
}

function PaymentQrImage({ src, amount, transferCode }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="payment-qr-image">
      {!loaded && <OfflinePaymentQr amount={amount} transferCode={transferCode} />}
      <img hidden={!loaded} src={src} width="540" height="640" alt="Mã QR chuyển khoản"
        referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => setLoaded(false)} />
    </div>
  );
}

function useCopyCode(value, message) {
  const notify = useToast();
  const [feedback, setFeedback] = useState("");
  const codeRef = useRef(null);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const selection = window.getSelection();
      if (!codeRef.current || !selection) {
        setFeedback("Hãy chọn và sao chép nội dung thủ công.");
        return;
      }
      selection.selectAllChildren(codeRef.current);
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch {
        // Keep the selection for manual copying.
      }
      if (!copied) {
        setFeedback("Nội dung đã được chọn. Hãy sao chép thủ công.");
        return;
      }
      selection.removeAllRanges();
    }
    setFeedback(message);
    notify(message, { announcedInline: true });
  }

  return { codeRef, copyCode, feedback };
}

function OrderCode({ order }) {
  const code = order.orderCode || order.id;
  const { codeRef, copyCode, feedback } = useCopyCode(code, "Đã sao chép mã đơn.");
  return (
    <>
      <div className="order-code">
        <small className="order-id">Mã đơn {!order.orderCode && "#"}<span ref={codeRef}>{code}</span></small>
        <button type="button" className="text-button" onClick={copyCode}>Sao chép mã đơn</button>
      </div>
      {feedback && <small role="status">{feedback}</small>}
    </>
  );
}

export function PaymentQrCard({ order, amount: customAmount, transferCode: customCode, title = "Thanh toán qua mã QR" }) {
  const amount = order ? order.total : customAmount;
  const transferCode = customCode || order?.orderCode || `CONAN-${order.id.slice(0, 8).toUpperCase()}`;
  const { codeRef, copyCode, feedback } = useCopyCode(transferCode, "Đã sao chép nội dung chuyển khoản.");
  const received = order?.receivedAmount ?? 0;
  const expiredDeadline = order?.paymentDeadline && new Date(order.paymentDeadline).getTime() <= Date.now();
  const canPay = Number.isSafeInteger(amount) && amount > 0
    && (!order || (
      ["PENDING", "CONFIRMED"].includes(order.status)
      && received <= 0
      && !expiredDeadline
    ));
  const { bank, bankId, number, name } = transferAccount;
  const src = `https://img.vietqr.io/image/${bankId}-${number}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(transferCode)}&accountName=${encodeURIComponent(name)}`;

  return (
    <section className="payment-qr-card" aria-labelledby="payment-qr-title">
      {canPay && <PaymentQrImage key={src} src={src} amount={amount} transferCode={transferCode} />}
      <div className="payment-qr-details">
        <h2 id="payment-qr-title">{title}</h2>
        {!canPay && <p>Đơn hàng hiện không thể thanh toán qua mã QR.</p>}
        <dl>
          <div><dt>Ngân hàng</dt><dd>{bank}</dd></div>
          <div><dt>Chủ tài khoản</dt><dd>{name}</dd></div>
          <div><dt>Số tiền</dt><dd className="payment-qr-amount">{money(amount)}</dd></div>
          <div><dt>Nội dung chuyển khoản</dt><dd><code ref={codeRef}>{transferCode}</code></dd></div>
        </dl>
        {canPay && <>
          <button type="button" onClick={copyCode}>Sao chép nội dung</button>
          <p className="payment-qr-feedback" role="status">{feedback}</p>
        </>}
      </div>
    </section>
  );
}

export function OrderLines({ items }) {
  return (
    <ul className="order-lines">
      {items.map((line) => (
        <li key={line.sku}>
          <span>
            <strong>{line.title ?? `SKU ${line.sku}`}</strong>
            {(line.volume || line.edition) && (
              <small>{[line.volume && `Tập ${line.volume}`, line.edition].filter(Boolean).join(" · ")}</small>
            )}
          </span>
          <span className="order-line-price">
            × {line.qty}
            {line.price != null && <small>{money(line.price)} / cuốn</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function OrderMetadata({ order }) {
  return (
    <dl className="order-meta">
      <div><dt>Người nhận</dt><dd>{order.recipient}</dd></div>
      <div><dt>Điện thoại</dt><dd>{order.phone}</dd></div>
      <div><dt>Địa chỉ giao hàng</dt><dd>{order.address}</dd></div>
      <div><dt>Thanh toán</dt><dd>{payments[order.payment] ?? "Phương thức thanh toán cũ"}</dd></div>
      {order.voucherCode && (
        <div><dt>Mã giảm giá</dt><dd>{order.voucherCode} (−{money(order.discountTotal ?? 0)})</dd></div>
      )}
    </dl>
  );
}

function OrderProgress({ value }) {
  const current = steps.indexOf(value);
  if (current === -1) return null;
  return (
    <ol className="order-progress" aria-label="Tiến độ giao hàng">
      {steps.map((step, index) => (
        <li key={step} data-complete={index <= current} aria-current={index === current ? "step" : undefined}>
          <span className="progress-marker" aria-hidden="true">
            {index < current ? <Icon name="check" size={16} /> : <span />}
          </span>
          {status[step]}
        </li>
      ))}
    </ol>
  );
}

export default function Orders({ id, initialOrder, onList, onOpen, onShop }) {
  const { data, error, loading, reload } = useResource(id ? `orders/${encodeURIComponent(id)}` : "orders", 12000);
  const [confirmingId, setConfirmingId] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const [confirmNotice, setConfirmNotice] = useState("");
  const order = data ?? ([403, 404].includes(error?.status) ? null : initialOrder);
  const rows = id ? (order ? [order] : []) : data ?? [];

  async function confirmReceived(targetId) {
    if (confirmingId) return;
    setConfirmingId(targetId);
    setConfirmError("");
    setConfirmNotice("");
    try {
      await api(`orders/${encodeURIComponent(targetId)}/confirm-received`, "POST");
      setConfirmNotice("Cảm ơn bạn! Đơn hàng đã được xác nhận nhận hàng thành công.");
      reload();
    } catch (e) {
      setConfirmError(e.message);
    } finally {
      setConfirmingId("");
    }
  }

  async function cancelOrder(targetId) {
    if (confirmingId) return;
    setConfirmingId(targetId);
    setConfirmError("");
    setConfirmNotice("");
    try {
      await api(`orders/${encodeURIComponent(targetId)}/cancel`, "POST");
      setConfirmNotice("Đơn hàng đã được hủy và hoàn lại tồn kho/lượt ưu đãi.");
      reload();
    } catch (e) {
      setConfirmError(e.message);
    } finally {
      setConfirmingId("");
    }
  }

  async function requestReturn(targetId) {
    if (confirmingId) return;
    const reason = window.prompt("Nhập lý do yêu cầu hoàn trả (tối đa 1000 ký tự):");
    if (!reason || !reason.trim()) return;
    setConfirmingId(targetId);
    setConfirmError("");
    setConfirmNotice("");
    try {
      await api("returns", "POST", { orderId: targetId, reason: reason.trim() });
      setConfirmNotice("Đã gửi yêu cầu hoàn trả. Nhà sách sẽ xử lý trong thời gian sớm nhất.");
      reload();
    } catch (e) {
      setConfirmError(e.message);
    } finally {
      setConfirmingId("");
    }
  }

  function withinReturnWindow(order) {
    if (order.status !== "DELIVERED" && order.status !== "COMPLETED") return false;
    const base = order.deliveredAt || order.created;
    if (!base) return true;
    return Date.now() - new Date(base).getTime() <= 7 * 24 * 60 * 60 * 1000;
  }

  return (
    <section className="orders-page">
      {id && <button className="back" onClick={onList}><Icon name="back" size={17} /> Đơn hàng của tôi</button>}
      <div className="page-heading heading">
        <h1>{id ? "Chi tiết đơn hàng" : "Đơn hàng của tôi"}</h1>
        {(data || order) && <button onClick={reload} disabled={loading}><Icon name="refresh" size={17} /> Làm mới</button>}
      </div>
      {confirmNotice && <p role="status" className="success-note"><Icon name="check" size={18} /> {confirmNotice}</p>}
      {confirmError && <p role="alert" className="alert">{confirmError}</p>}
      {error && <p role="alert" className="alert">
        {id && [403, 404].includes(error.status) ? "Không tìm thấy đơn hàng này." : error.message}{" "}
        <button onClick={reload}>Thử lại</button>
      </p>}
      {loading && !data && !order && <p role="status" className="loading-state">Đang tải đơn hàng…</p>}
      {!id && !error && !loading && data?.length === 0 && <div className="panel empty-state">
        <span className="surface-icon"><Icon name="box" size={28} /></span>
        <h2>Bạn chưa có đơn hàng</h2>
        <p>Sau khi đặt truyện, bạn có thể theo dõi giao hàng tại đây.</p>
        <button className="primary" onClick={onShop}>Khám phá kệ truyện <Icon name="arrow" size={18} /></button>
      </div>}
      {rows.map((order) => (
        <article className="panel order-card" key={order.id}>
          <div className="heading order-card-head">
            <div>
              <OrderCode order={order} />
              {order.created && <time dateTime={order.created}>{orderDate.format(new Date(order.created))}</time>}
            </div>
            <h3 className="order-status" data-status={order.status}><span aria-hidden="true" />{status[order.status] ?? order.status}</h3>
          </div>
          {id && <OrderProgress value={order.status} />}
          <OrderLines items={order.items} />
          {id && <OrderMetadata order={order} />}
          <div className="heading order-footer">
            <span>Tổng đơn hàng <strong>{money(order.total)}</strong></span>
            <div className="order-footer-actions">
              {(order.status === "PENDING" || order.status === "CONFIRMED") && (
                <button
                  type="button"
                  disabled={confirmingId === order.id}
                  onClick={() => cancelOrder(order.id)}
                >
                  {confirmingId === order.id ? "Đang hủy…" : "Hủy đơn"}
                </button>
              )}
              {order.status === "DELIVERED" && (
                <button
                  type="button"
                  className="primary"
                  disabled={confirmingId === order.id}
                  onClick={() => confirmReceived(order.id)}
                >
                  <Icon name="check" size={16} />{" "}
                  {confirmingId === order.id ? "Đang xác nhận…" : "Xác nhận đã nhận hàng"}
                </button>
              )}
              {withinReturnWindow(order) && (
                <button
                  type="button"
                  disabled={confirmingId === order.id}
                  onClick={() => requestReturn(order.id)}
                >
                  Yêu cầu hoàn trả
                </button>
              )}
              {!id && <button onClick={() => onOpen(order.id)} aria-label={`Xem chi tiết đơn ${order.id}`}>
                Xem chi tiết <Icon name="arrow" size={16} />
              </button>}
            </div>
          </div>
          {id && order.payment === "ONLINE" && <PaymentQrCard order={order} />}
        </article>
      ))}
    </section>
  );
}
