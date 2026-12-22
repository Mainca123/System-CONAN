import { money } from "./api";

const VN_TZ = "Asia/Ho_Chi_Minh";
const vnDateFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN_TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const vnNumberFmt = new Intl.NumberFormat("vi-VN");

const DICTIONARY = {
  role: {
    admin: "Quản trị viên",
    staff: "Nhân viên nhà sách",
    customer: "Khách hàng",
  },
  order: {
    PENDING: "Chờ thanh toán",
    CONFIRMING: "Đang xác nhận đơn",
    RELEASING: "Đang bỏ giữ hàng",
    CONFIRMED: "Đã xác nhận, chờ gửi hàng",
    SHIPPED: "Đang giao",
    DELIVERED: "Đã giao",
    COMPLETED: "Khách đã nhận hàng",
    CANCELLED: "Đã hủy",
    OUT_OF_STOCK: "Không đủ hàng",
    PAYMENT_FAILED: "Thanh toán thất bại",
    EXPIRED: "Đã hết hạn thanh toán",
    RETURN_REQUESTED: "Khách yêu cầu trả hàng",
    RETURNED: "Đã duyệt trả hàng",
    REFUNDED: "Đã hoàn tiền",
  },
  payment: {
    UNPAID: "Chưa thanh toán",
    PENDING: "Chờ thanh toán",
    PAID: "Đã thanh toán",
    FAILED: "Thanh toán thất bại",
    REFUND_PENDING: "Chờ hoàn tiền",
    REFUNDED: "Đã hoàn tiền",
  },
  method: {
    COD: "Thanh toán khi nhận hàng",
    ONLINE: "Chuyển khoản bằng mã QR",
    BANK_TRANSFER: "Chuyển khoản bằng mã QR",
  },
  reconciliation: {
    NOT_RECEIVED: "Chưa nhận tiền",
    UNDERPAID: "Khách chuyển thiếu",
    OVERPAID: "Khách chuyển thừa",
    NEEDS_REVIEW: "Cần kiểm tra",
    SETTLED: "Đã đối soát",
    SETTLED_WITH_EXCESS: "Đã đối soát, còn tiền thừa",
    MATCHED: "Đã khớp số tiền",
    REFUND_PENDING: "Chờ hoàn tiền",
    REFUNDED: "Đã hoàn tiền",
  },
  return: {
    PENDING: "Chờ duyệt",
    APPROVED: "Đã duyệt trả hàng",
    REJECTED: "Đã từ chối",
    COMPLETED: "Đã hoàn tiền",
    REFUNDED: "Đã hoàn tiền",
  },
  stock: {
    IMPORT: "Nhập kho",
    EXPORT_ORDER: "Xuất kho theo đơn",
    RESERVE: "Giữ hàng cho đơn",
    CONFIRM_RESERVE: "Xác nhận xuất hàng đã giữ",
    CANCEL_RESTORE: "Bỏ giữ hàng / nhập trả kho",
    ADJUSTMENT: "Điều chỉnh tồn kho",
  },
  promotion: {
    DRAFT: "Bản nháp",
    SCHEDULED: "Đã lên lịch",
    ACTIVE: "Đang áp dụng",
    PAUSED: "Đã tạm dừng",
    EXPIRED: "Đã hết hạn",
    EXHAUSTED: "Đã hết lượt",
  },
  target: {
    BOOK: "Bộ truyện",
    GENRE: "Thể loại",
    AUTHOR: "Tác giả",
  },
  visibility: {
    PUBLIC: "Mọi khách hàng",
    CLAIM_REQUIRED: "Cần lưu mã vào ví trước khi dùng",
    PRIVATE: "Chỉ khách được cấp mã",
  },
  discount: {
    PERCENT: "Giảm theo phần trăm",
    FIXED_AMOUNT: "Giảm số tiền cố định",
    AMOUNT: "Giảm số tiền cố định",
  },
  intent: {
    REVENUE: "Doanh thu",
    ORDERS: "Đơn hàng",
    RETURNS: "Trả hàng",
    INVENTORY: "Tồn kho",
    PROMOTIONS: "Khuyến mãi",
    OVERVIEW: "Tổng quan kinh doanh",
    GENERAL: "Tra cứu chung",
  },
  metric: {
    totalRevenue: "Doanh thu từ các đơn đã xác nhận đến hoàn tất",
    todayRevenue: "Doanh thu hôm nay",
    totalOrders: "Tổng số đơn",
    pendingOrders: "Đơn đang chờ",
    confirmingOrders: "Đơn đang xác nhận",
    releasingOrders: "Đơn đang bỏ giữ hàng",
    confirmedOrders: "Đơn đã xác nhận",
    shippedOrders: "Đơn đang giao",
    deliveredOrders: "Đơn đã giao",
    completedOrders: "Đơn khách đã nhận",
    cancelledOrders: "Đơn đã hủy",
    returnRequestedOrders: "Đơn có yêu cầu trả hàng",
    returnedOrders: "Đơn đã duyệt trả hàng",
    refundedOrders: "Đơn đã hoàn tiền",
    outOfStockOrders: "Đơn không đủ hàng",
    paymentFailedOrders: "Đơn thanh toán thất bại",
    expiredOrders: "Đơn hết hạn thanh toán",
    pendingReturns: "Yêu cầu trả hàng chờ duyệt",
    unreconciledPayments: "Khoản thanh toán cần xử lý",
    totalBooks: "Tổng số bộ truyện",
    totalSkus: "Tổng số phiên bản",
    lowStockSkus: "Phiên bản còn 1–5 cuốn",
    outOfStockSkus: "Phiên bản hết hàng",
    activePromotions: "Chiến dịch đang áp dụng",
  },
  transaction: {
    UNMATCHED: "Chưa tìm thấy đơn tương ứng",
    EXTRA_AFTER_PAID: "Nhận thêm sau khi thanh toán",
    LATE_AFTER_CANCEL: "Nhận tiền sau khi hủy hoặc hết hạn",
    DUPLICATE: "Giao dịch trùng",
    IGNORED_OUTGOING: "Bỏ qua giao dịch chi ra",
    MATCHED: "Đã khớp đơn hàng",
  },
};

const CURRENCY_METRICS = new Set(["totalRevenue", "todayRevenue"]);

export function labelFor(domain, value, fallback = "Chưa xác định") {
  if (value == null || value === "") return fallback;
  const table = DICTIONARY[domain];
  if (!table) return fallback;
  const key = String(value);
  return Object.hasOwn(table, key) ? table[key] : fallback;
}

export function foldVietnamese(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function formatPortalDate(value) {
  if (!value) return "Chưa có thông tin";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa có thông tin";
  return vnDateFmt.format(date);
}

export function formatNumber(value) {
  if (value == null || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num) ? vnNumberFmt.format(num) : "—";
}

export function formatMetric(key, value) {
  if (value == null || value === "") return "Chưa có dữ liệu";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  if (CURRENCY_METRICS.has(key)) return money(num);
  return vnNumberFmt.format(num);
}

export function formatActor(actor) {
  if (!actor) return "Hệ thống";
  const map = {
    admin: "Thao tác quản lý",
    staff: "Nhân viên nhà sách",
    system: "Hệ thống",
    scheduler: "Tác vụ tự động",
    "sepay-webhook": "Hệ thống ghi nhận chuyển khoản",
  };
  return map[String(actor)] ?? String(actor);
}

export function formatStockNote(note) {
  if (!note) return "Chưa có ghi chú";
  const exact = {
    "Order cancelled": "Đã hủy đơn",
    "Return approved": "Đã duyệt trả hàng",
    "Cancel for refund": "Hủy đơn để hoàn tiền",
    Shipment: "Xuất hàng để giao",
    CHECKOUT_ROLLBACK: "Hoàn tác giữ hàng do đặt hàng chưa thành công",
    RECONCILIATION_HOLD: "Bỏ giữ hàng trong khi chờ đối soát",
  };
  return exact[note] ?? note;
}

/**
 * Convert an ISO timestamp (or Date) to a `YYYY-MM-DDTHH:mm` string in Asia/Ho_Chi_Minh (UTC+7).
 */
export function toVietnamDateTimeLocal(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

/**
 * Convert a `YYYY-MM-DDTHH:mm` wall-clock string entered in Asia/Ho_Chi_Minh (UTC+7)
 * into a UTC ISO-8601 instant string.
 */
export function fromVietnamDateTimeLocal(localStr) {
  if (!localStr) return null;
  const trimmed = String(localStr).trim();
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+07:00`
    : `${trimmed}+07:00`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
