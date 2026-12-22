import { test, expect } from "@playwright/test";

const created = "2026-12-22T02:00:00Z";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const row = (page, text) => page.getByRole("row").filter({ hasText: text });

async function confirm(page, name) {
  await button(page, name).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await button(dialog, name).click();
  await expect(dialog).toHaveCount(0);
}

async function mockOperations(page, role = "staff") {
  const orders = Array.from({ length: 21 }, (_, i) => ({
    id: "order-id-" + (i + 1), orderCode: "DH-" + (i + 1), recipient: "Đỗ Quyên " + (i + 1),
    address: "123 Phố Hàng Bài", phone: "0912345678", payment: i % 2 ? "COD" : "ONLINE",
    status: i === 1 ? "PENDING" : "CONFIRMED", created, total: 90000,
    items: [{ sku: 42, qty: 3, title: "Mùa gió", price: 30000, edition: "Bìa mềm", volume: 1 }],
  }));
  const payments = Array.from({ length: 23 }, (_, i) => ({
    orderId: "order-id-" + (i + 1), orderCode: "DH-" + (i + 1), owner: "Kim", method: "ONLINE",
    transactionId: "TX-" + (i + 1), expectedAmount: 90000, receivedAmount: i === 0 ? 95000 : 80000,
    orderStatus: ["PENDING", "RETURNED", "CANCELLED", "EXPIRED"][i] || "PENDING",
    paymentStatus: i === 1 || i === 2 ? "REFUND_PENDING" : "PENDING",
    reconciliationState: ["OVERPAID", "REFUND_PENDING", "REFUND_PENDING", "NEEDS_REVIEW", "SETTLED"][i] || "UNDERPAID",
    updatedAt: created, paymentDeadline: created, reconciliationNote: "Kiểm tra tại quầy",
  }));
  const returns = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1, orderId: "order-id-" + (i + 1), owner: "Hà Anh", reason: "Bìa bị rách " + (i + 1),
    status: i === 1 ? "APPROVED" : "PENDING", refundAmount: 90000, createdAt: created, updatedAt: created,
  }));
  const state = { writes: [], invalid: [], conflict: false };
  await page.route("**/api/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(5);
    const method = request.method();
    if (path === "auth/me") return route.fulfill({ json: { id: 7, displayName: "Kim", role } });
    if (path === "catalog") return route.fulfill({ json: [
      { id: 1, title: "Đất", price: 90000, available: 2 }, { id: 2, title: "Trời", available: 1 },
    ] });
    if (method === "GET") {
      if (path === "orders/admin") return route.fulfill({ json: orders });
      if (path === "payments/admin/reconciliation") return route.fulfill({ json: payments });
      if (path === "returns/admin") return route.fulfill({ json: returns });
      if (path.startsWith("orders/")) state.invalid.push(path);
      return route.fulfill({ json: [] });
    }
    const body = request.postDataJSON();
    state.writes.push({ method, path, body });
    const [, , id, action] = path.split("/");
    if (path.startsWith("orders/admin/")) {
      const order = orders.find(o => o.id === id);
      if (state.conflict) {
        state.conflict = false;
        order.status = "SHIPPED";
        return route.fulfill({ status: 409, json: { message: "Đơn đã thay đổi." } });
      }
      order.status = action === "cancel" ? "CANCELLED" : body.status;
      return route.fulfill({ status: 204 });
    }
    if (path.startsWith("returns/admin/")) {
      const item = returns.find(r => r.id === Number(id));
      item.status = { approve: "APPROVED", refund: "COMPLETED", reject: "REJECTED" }[action];
      item.adminNote = body.adminNote;
      return route.fulfill({ json: item });
    }
    if (path.startsWith("payments/admin/")) {
      const item = payments.find(p => p.orderId === id);
      if (body.action === "ACCEPT") Object.assign(item, { reconciliationState: "SETTLED", paymentStatus: "PAID" });
      if (body.action === "REFUND_OUTSIDE") Object.assign(item, { reconciliationState: "REFUNDED", paymentStatus: "REFUNDED" });
      if (body.action === "CANCEL_FOR_REFUND") Object.assign(item, { reconciliationState: "REFUND_PENDING", paymentStatus: "REFUND_PENDING", orderStatus: "CANCELLED" });
      return route.fulfill({ json: item });
    }
    return route.fulfill({ status: 404 });
  });
  return state;
}

test("Staff overview filters the queue, preserves page and only uses authorized order reads", async ({ page }) => {
  const state = await mockOperations(page);
  await page.goto("/nha-sach");
  await expect(page.getByRole("button", { name: /Bộ truyện còn hàng/ })).toContainText("1");
  await page.getByRole("button", { name: /Đơn chờ gửi hàng/ }).click();
  await expect(page.getByLabel("Trạng thái đơn hàng")).toHaveValue("CONFIRMED");
  await expect(page.getByRole("table")).not.toContainText(/0912345678|Hàng Bài/);
  await button(page, "Trang sau").click();
  await button(row(page, "DH-21"), "Xem chi tiết").click();
  await expect(page.getByText("0912345678")).toBeVisible();
  await expect(page.getByText("Mùa gió")).toBeVisible();
  await confirm(page, "Bắt đầu giao hàng");
  await confirm(page, "Xác nhận đã giao hàng");
  await expect(page.locator(".ops .portal-badge")).toHaveText("Đã giao");
  await button(page, "Quay lại danh sách").click();
  await expect(row(page, "DH-20")).toBeVisible();
  await expect(row(page, "DH-21")).toHaveCount(0);
  await button(page, "Xóa bộ lọc").click();
  await page.getByRole("searchbox").fill("do quyen 2");
  await page.getByLabel("Phương thức thanh toán").selectOption("COD");
  await button(page.locator("tbody tr", { has: page.getByText("DH-2", { exact: true }) }), "Xem chi tiết").click();
  await confirm(page, "Hủy đơn hàng");
  expect(state.writes).toEqual([
    { method: "PATCH", path: "orders/admin/order-id-21", body: { status: "SHIPPED" } },
    { method: "PATCH", path: "orders/admin/order-id-21", body: { status: "DELIVERED" } },
    { method: "POST", path: "orders/admin/order-id-2/cancel", body: null },
  ]);
  expect(state.invalid).toEqual([]);
});

test("A stock conflict refreshes the selected order on mobile", async ({ page }) => {
  const state = await mockOperations(page);
  state.conflict = true;
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/nha-sach?tab=orders&view=detail&id=order-id-1");
  await confirm(page, "Bắt đầu giao hàng");
  await expect(page.getByRole("alert")).toContainText("kiểm tra lại");
  await expect(button(page, "Xác nhận đã giao hàng")).toBeEnabled();
  expect(await page.locator(".ops").evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
  expect(state.invalid).toEqual([]);
});

test("Reconciliation translates states, pages exceptions and guards staff acceptance and closed orders", async ({ page }) => {
  const state = await mockOperations(page);
  await page.goto("/nha-sach?tab=reconciliation");
  await expect(button(page, "Cần xử lý (22)")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("table")).not.toContainText(/PENDING|UNDERPAID|OVERPAID|NEEDS_REVIEW/);
  await expect(page.getByLabel("Số dòng mỗi trang")).toHaveValue("20");
  await button(page, "Trang sau").click();
  await expect(row(page, "DH-23")).toBeVisible();
  await button(page, "Tất cả (23)").click();
  await page.getByRole("searchbox").fill("TX-1");
  await button(page.locator("tbody tr", { has: page.getByText("DH-1", { exact: true }) }), "Xem chi tiết").click();
  await expect(page.getByText("Cần quản trị viên xác nhận khoản thừa")).toBeVisible();
  await expect(page.getByText(/Thừa 5.000/)).toBeVisible();
  await expect(button(page, "Chấp nhận số tiền đã nhận")).toBeDisabled();
  await button(page, "Quay lại danh sách").click();
  await page.getByRole("searchbox").fill("TX-4");
  await button(page, "Xem chi tiết").click();
  await expect(button(page, "Chấp nhận số tiền đã nhận")).toBeDisabled();
  await expect(button(page, "Hủy đơn và chuyển sang chờ hoàn tiền")).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

for (const root of ["/nha-sach", "/quan-tri"]) {
  test("Returned payments have only the linked return refund flow in " + root, async ({ page }) => {
    const state = await mockOperations(page, root === "/quan-tri" ? "admin" : "staff");
    await page.goto(root + "?tab=reconciliation&view=detail&id=order-id-2");
    await button(page, "Mở trong Yêu cầu trả hàng").waitFor();
    await expect(button(page, "Xác nhận đã hoàn tiền ngoài hệ thống")).toHaveCount(0);
    await button(page, "Mở trong Yêu cầu trả hàng").click();
    await expect(page).toHaveURL(root + "?tab=returns&view=detail&id=2");
    await confirm(page, "Xác nhận đã hoàn tiền cho khách");
    await expect(page.locator(".ops .portal-badge")).toHaveText("Đã hoàn tiền");
    await expect(page.locator(".ops textarea")).toHaveCount(0);
    expect(state.writes).toEqual([{ method: "POST", path: "returns/admin/2/refund", body: {} }]);
  });
}

test("Admin accepts excess and records top-up, cancellation and external refund with explicit confirmation", async ({ page }) => {
  const state = await mockOperations(page, "admin");
  await page.goto("/quan-tri?tab=reconciliation&view=detail&id=order-id-1");
  await confirm(page, "Chấp nhận số tiền đã nhận");
  await page.goto("/nha-sach?tab=reconciliation&view=detail&id=order-id-6");
  const note = page.getByLabel(/Ghi chú đối soát/);
  await expect(note).toHaveAttribute("maxlength", "300");
  await note.fill("Đã gọi khách");
  await confirm(page, "Ghi nhận chờ khách chuyển thêm");
  await confirm(page, "Hủy đơn và chuyển sang chờ hoàn tiền");
  await confirm(page, "Xác nhận đã hoàn tiền ngoài hệ thống");
  expect(state.writes.map(w => w.body)).toEqual([{ action: "ACCEPT" }, { action: "WAIT_TOP_UP", note: "Đã gọi khách" },
    { action: "CANCEL_FOR_REFUND" }, { action: "REFUND_OUTSIDE" }]);
});

test("Return search, paging, approval, refund and rejection preserve notes and lock completed records", async ({ page }) => {
  const state = await mockOperations(page);
  await page.goto("/nha-sach?tab=returns");
  await button(page, "Trang sau").click();
  await button(row(page, "#12"), "Xem chi tiết").click();
  await expect(page.getByLabel(/Ghi chú nội bộ/)).toHaveAttribute("maxlength", "500");
  await page.getByLabel(/Ghi chú nội bộ/).fill("Đã kiểm tra");
  await confirm(page, "Duyệt trả hàng");
  await expect(page.getByText("Đã kiểm tra", { exact: true })).toBeVisible();
  await confirm(page, "Xác nhận đã hoàn tiền cho khách");
  await expect(page.locator(".ops .portal-badge")).toHaveText("Đã hoàn tiền");
  await button(page, "Quay lại danh sách").click();
  await page.getByRole("searchbox").fill("bia bi rach 3");
  await page.getByLabel("Trạng thái trả hàng").selectOption("PENDING");
  await button(page, "Xem chi tiết").click();
  await button(page, "Từ chối yêu cầu").click();
  await button(page.getByRole("dialog"), "Hủy").click();
  expect(state.writes).toHaveLength(2);
  await confirm(page, "Từ chối yêu cầu");
  await expect(page.locator(".ops .portal-badge")).toHaveText("Đã từ chối");
  await expect(page.locator(".ops textarea")).toHaveCount(0);
  expect(state.writes).toEqual([
    { method: "POST", path: "returns/admin/12/approve", body: { adminNote: "Đã kiểm tra" } },
    { method: "POST", path: "returns/admin/12/refund", body: {} },
    { method: "POST", path: "returns/admin/3/reject", body: {} },
  ]);
});
