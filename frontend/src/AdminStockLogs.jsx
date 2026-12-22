import React from "react";
import { useResource } from "./useResource";
import { StatusBadge, usePortalList, usePortalRoute } from "./PortalCommon";
import { formatActor, formatNumber, formatPortalDate, formatStockNote, labelFor, toVietnamDateTimeLocal } from "./portalLabels";
import { AdminList, ChildHeader, CopyValue, Details, RecordView, ResourceState, matches } from "./Admin";

const movementTypes = ["IMPORT", "EXPORT_ORDER", "RESERVE", "CONFIRM_RESERVE", "CANCEL_RESTORE", "ADJUSTMENT"];
const change = row => (row.quantity > 0 ? "+" : "") + formatNumber(row.quantity);
const direction = row => row.quantity > 0 ? "Tăng" : row.quantity < 0 ? "Giảm" : "Không đổi";
const note = row => formatStockNote(row.note).replace("Nhả giữ kho", "Bỏ giữ hàng");
const movement = row => <StatusBadge tone={row.quantity === 0 ? "info" : row.quantity > 0 ? "success" : "warning"}>
  {labelFor("stock", row.type)}
</StatusBadge>;

export default function StockLogs({ catalog }) {
  const { view, userId } = usePortalRoute();
  const logs = useResource("catalog/stock-logs?limit=200", 0, userId);
  const list = usePortalList("stock-logs", { pageSize: 20 });
  const { type, from, to, sign } = list.filters;
  const titles = new Map(catalog.data?.map(book => [String(book.id), book.title]));
  const book = row => titles.get(String(row.bookId)) || "Bộ truyện #" + row.bookId;
  if (view === "detail") return <RecordView resource={logs}>{row => <>
    <ChildHeader title="Chi tiết biến động kho" />
    <section className="portal-card">
      <Details fields={{
        "Thời điểm": formatPortalDate(row.createdAt), "Mã biến động": row.id,
        "Bộ truyện": book(row), "Mã bộ truyện": row.bookId, "Mã phiên bản": row.skuId,
        "Mã đơn hàng": <CopyValue label="Sao chép mã đơn hàng" value={row.orderId} />,
        "Loại biến động": movement(row), "Thay đổi (cuốn)": change(row),
        "Số cuốn sau thay đổi": formatNumber(row.stockAfter),
        "Người hoặc hệ thống thực hiện": formatActor(row.performedBy), "Ghi chú": note(row),
      }} />
      {row.quantity === 0 && <p>Giữ hoặc bỏ giữ hàng có thể không làm thay đổi số cuốn thực tế trong kho.</p>}
    </section>
  </>}</RecordView>;
  const rows = (logs.data || []).filter(row => {
    const date = toVietnamDateTimeLocal(row.createdAt).slice(0, 10);
    return (!type || type === row.type) && (!sign || sign === direction(row)) && (!from || date >= from) && (!to || date <= to)
      && matches(list.query, book(row), row.bookId, row.skuId, row.orderId, row.performedBy, formatActor(row.performedBy), row.note, note(row));
  });
  return <>
    {catalog.error && <ResourceState resource={catalog} label="tên bộ truyện" />}
    <AdminList title="Nhật ký kho" description="Hiển thị tối đa 200 biến động gần nhất" resource={logs} list={list}
      search="Tìm sách, mã đơn, người thực hiện hoặc ghi chú" rows={rows}
      filters={[["type", "Loại biến động", "stock", movementTypes], ["sign", "Thay đổi", null, ["Tăng", "Giảm", "Không đổi"]],
        ["from", "Từ ngày", "date"], ["to", "Đến ngày", "date"]]}
      columns={{
        "Thời điểm": row => formatPortalDate(row.createdAt), "Bộ truyện": book, "Loại biến động": movement,
        "Thay đổi (cuốn)": change, "Số cuốn sau thay đổi": row => formatNumber(row.stockAfter),
        "Thực hiện": row => formatActor(row.performedBy), "Ghi chú": note,
      }} />
  </>;
}
