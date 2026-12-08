import React from "react";
import { money, status } from "./api";
import { useResource } from "./useResource";
import Icon from "./Icon";

const payments = {
  COD: "Khi nhận hàng (COD)",
  SIM_OK: "Thanh toán mô phỏng",
  SIM_FAIL: "Thanh toán mô phỏng",
};

const orderDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const steps = ["CONFIRMED", "SHIPPED", "DELIVERED"];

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
      <div><dt>Thanh toán</dt><dd>{payments[order.payment] ?? order.payment}</dd></div>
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

export default function Orders({ id, onList, onOpen, onShop }) {
  const { data, error, loading, reload } = useResource(id ? `orders/${encodeURIComponent(id)}` : "orders", 12000);
  const rows = id ? (data ? [data] : []) : data ?? [];
  return (
    <section className="orders-page">
      {id && <button className="back" onClick={onList}><Icon name="back" size={17} /> Đơn hàng của tôi</button>}
      <div className="page-heading heading">
        <h1>{id ? "Chi tiết đơn hàng" : "Đơn hàng của tôi"}</h1>
        {data && <button onClick={reload} disabled={loading}><Icon name="refresh" size={17} /> Làm mới</button>}
      </div>
      {error && <p role="alert" className="alert">
        {error.status === 404 ? "Không tìm thấy đơn hàng này." : error.message}{" "}
        <button onClick={reload}>Thử lại</button>
      </p>}
      {loading && !data && <p role="status" className="loading-state">Đang tải đơn hàng…</p>}
      {!id && data?.length === 0 && <div className="panel empty-state">
        <span className="surface-icon"><Icon name="box" size={28} /></span>
        <h2>Bạn chưa có đơn hàng</h2>
        <button className="primary" onClick={onShop}>Khám phá kệ truyện <Icon name="arrow" size={18} /></button>
      </div>}
      {rows.map((order) => (
        <article className="panel order-card" key={order.id}>
          <div className="heading order-card-head">
            <div>
              <small className="order-id">Mã đơn #{order.id}</small>
              {order.created && <time dateTime={order.created}>{orderDate.format(new Date(order.created))}</time>}
            </div>
            <h3 className="order-status" data-status={order.status}><span aria-hidden="true" />{status[order.status] ?? order.status}</h3>
          </div>
          {id && <OrderProgress value={order.status} />}
          <OrderLines items={order.items} />
          {id && <OrderMetadata order={order} />}
          <div className="heading order-footer">
            <span>Tổng đơn hàng <strong>{money(order.total)}</strong></span>
            {!id && <button onClick={() => onOpen(order.id)} aria-label={`Xem chi tiết đơn ${order.id}`}>
              Xem chi tiết <Icon name="arrow" size={16} />
            </button>}
          </div>
        </article>
      ))}
    </section>
  );
}
