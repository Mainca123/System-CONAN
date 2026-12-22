export const sessionExpired = "conan:session-expired";
let sessionRevision = 0;

export function advanceSession() {
  sessionRevision += 1;
}

export function sessionVersion() {
  return sessionRevision;
}

export async function currentUser() {
  try {
    return await api("auth/me");
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}
export async function api(path, method = "GET", body, extra = {}) {
  const requestedRevision = sessionRevision;
  const headers = { ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers["X-Conan-Request"] = "1";
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), path.endsWith("assistant/ask") ? 75000 : 20000);
  let response;
  let text;
  try {
    response = await fetch("/api/" + path, {
      method,
      headers,
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    text = await response.text();
  } catch {
    throw new Error(controller.signal.aborted
      ? "Nhà sách phản hồi chậm. Vui lòng thử lại."
      : "Không kết nối được với Nhà sách Conan. Vui lòng thử lại.");
  } finally {
    clearTimeout(timeout);
  }
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("auth/") && requestedRevision === sessionRevision) {
      window.dispatchEvent(new Event(sessionExpired));
    }
    const fallback = {
      401: "Vui lòng đăng nhập lại để tiếp tục.",
      403: "Tài khoản của bạn không có quyền thực hiện thao tác này.",
      404: "Không tìm thấy dữ liệu yêu cầu.",
      409: "Dữ liệu đã thay đổi. Vui lòng kiểm tra lại.",
      422: "Vui lòng kiểm tra lại các trường đã nhập.",
      429: "Có quá nhiều yêu cầu. Vui lòng thử lại sau.",
    }[response.status] || "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
    const message = [data?.message, data?.detail].find((value) => typeof value === "string" && value.trim());
    throw Object.assign(new Error(message || fallback), { status: response.status, code: data?.code });
  }
  if (response.status !== 204 && data == null) {
    throw new Error("Máy chủ trả về dữ liệu không hợp lệ. Vui lòng thử lại.");
  }
  return data;
}
export const money = (n) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    n,
  );
export const status = {
  PENDING: "Đang giữ hàng",
  CONFIRMING: "Đang xác nhận",
  RELEASING: "Đang hoàn giữ hàng",
  CONFIRMED: "Đã xác nhận",
  SHIPPED: "Đang giao",
  DELIVERED: "Đã giao",
  COMPLETED: "Đã nhận hàng",
  RETURN_REQUESTED: "Yêu cầu hoàn trả",
  RETURNED: "Đã hoàn trả",
  REFUNDED: "Đã hoàn tiền",
  CANCELLED: "Đã hủy",
  OUT_OF_STOCK: "Hết hàng",
  PAYMENT_FAILED: "Thanh toán thất bại",
  EXPIRED: "Đã hết hạn",
};
export function saved(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveLocal(key, value) {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Checkout and the cart can still use their in-memory state.
  }
}
