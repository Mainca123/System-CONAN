import React, { useState } from "react";
import { api, money, status } from "./api";
import Icon from "./Icon";
import { ListState } from "./PortalShell";
import { useResource } from "./useResource";

export function ReconciliationPanel({ isAdmin = false }) {
  const rec = useResource("payments/admin/reconciliation");
  const [busyId, setBusyId] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const list = rec.data ?? [];

  async function act(orderId, action) {
    if (busyId) return;
    setBusyId(orderId);
    setMsg("");
    setError("");
    try {
      await api(`payments/admin/${encodeURIComponent(orderId)}/reconcile`, "POST", { action });
      setMsg(`Đã xử lý đối soát (${action}) cho đơn.`);
      rec.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="portal-card">
      <div className="portal-card-head">
        <h2>Đối soát thanh toán ({list.length})</h2>
        <button type="button" onClick={rec.reload} disabled={rec.loading}>
          <Icon name="refresh" size={16} /> Làm mới
        </button>
      </div>
      {rec.error && <p role="alert" className="alert">{rec.error.message}</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      {msg && <p role="status" className="notice">{msg}</p>}
      {!list.length ? <ListState resource={rec}>Chưa có giao dịch thanh toán nào.</ListState> : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Trạng thái đơn</th>
                <th>Đối soát</th>
                <th>Phải thu</th>
                <th>Đã nhận</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => {
                const state = item.reconciliationState;
                const canAccept = state === "UNDERPAID" || state === "NEEDS_REVIEW" || (state === "OVERPAID" && isAdmin);
                const canCancel = item.orderStatus === "PENDING" || item.orderStatus === "CONFIRMED";
                return (
                  <tr key={item.orderId}>
                    <td><strong>{item.orderCode || item.orderId.slice(0, 8)}</strong></td>
                    <td><span className="badge">{status[item.orderStatus] ?? item.orderStatus}</span></td>
                    <td><span className="badge">{state}</span></td>
                    <td>{money(item.expectedAmount)}</td>
                    <td>{money(item.receivedAmount)}</td>
                    <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {state === "UNDERPAID" && (
                        <button type="button" disabled={busyId === item.orderId} onClick={() => act(item.orderId, "WAIT_TOP_UP")}>
                          Chờ bù tiền
                        </button>
                      )}
                      {canAccept && (
                        <button type="button" className="primary" disabled={busyId === item.orderId} onClick={() => act(item.orderId, "ACCEPT")}>
                          Chấp nhận
                        </button>
                      )}
                      {canCancel && (state === "UNDERPAID" || state === "OVERPAID" || state === "NEEDS_REVIEW") && (
                        <button type="button" disabled={busyId === item.orderId} onClick={() => act(item.orderId, "CANCEL_FOR_REFUND")}>
                          Hủy hoàn tiền
                        </button>
                      )}
                      {item.paymentStatus === "REFUND_PENDING" && (
                        <button type="button" disabled={busyId === item.orderId} onClick={() => act(item.orderId, "REFUND_OUTSIDE")}>
                          Đã hoàn tiền
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ReturnsPanel() {
  const returns = useResource("returns/admin");
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const list = returns.data ?? [];

  async function decide(id, action) {
    if (busyId != null) return;
    setBusyId(id);
    setMsg("");
    setError("");
    try {
      await api(`returns/admin/${id}/${action}`, "POST", {});
      setMsg("Đã cập nhật yêu cầu hoàn trả.");
      returns.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="portal-card">
      <div className="portal-card-head">
        <h2>Yêu cầu hoàn trả ({list.length})</h2>
        <button type="button" onClick={returns.reload} disabled={returns.loading}>
          <Icon name="refresh" size={16} /> Làm mới
        </button>
      </div>
      {returns.error && <p role="alert" className="alert">{returns.error.message}</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      {msg && <p role="status" className="notice">{msg}</p>}
      {!list.length ? <ListState resource={returns}>Chưa có yêu cầu hoàn trả nào.</ListState> : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Đơn hàng</th>
                <th>Lý do</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => (
                <tr key={item.id}>
                  <td>#{item.id}</td>
                  <td>{item.orderId.slice(0, 8)}</td>
                  <td>{item.reason}</td>
                  <td>{money(item.refundAmount)}</td>
                  <td><span className="badge">{item.status}</span></td>
                  <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {item.status === "PENDING" && (
                      <>
                        <button type="button" className="primary" disabled={busyId === item.id} onClick={() => decide(item.id, "approve")}>
                          Duyệt hoàn trả
                        </button>
                        <button type="button" disabled={busyId === item.id} onClick={() => decide(item.id, "reject")}>
                          Từ chối
                        </button>
                      </>
                    )}
                    {item.status === "APPROVED" && (
                      <button type="button" className="primary" disabled={busyId === item.id} onClick={() => decide(item.id, "refund")}>
                        Xác nhận đã hoàn tiền
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
