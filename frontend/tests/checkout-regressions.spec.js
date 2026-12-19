import { test, expect } from "@playwright/test";
import { ensureReaders, password, submitLogin } from "./auth-fixture";

test.beforeAll(async ({ playwright }) => {
  await ensureReaders(playwright, "reader");
});

test("Đăng ký và đăng xuất ngay trên trang nhà sách", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  const registration = page.getByRole("dialog");
  await registration.getByLabel("Tên hiển thị").fill("Bạn đọc mới");
  await registration.getByLabel("Email").fill("new-" + Date.now() + "@example.test");
  await registration.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await registration.getByLabel("Xác nhận mật khẩu", { exact: true }).fill(password);
  await registration.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();

  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("Giỏ khách và dữ liệu giao hàng được giữ khi đăng nhập lại và đơn hết hàng", async ({ page }) => {
  let sendProfile;
  const profileGate = new Promise((resolve) => { sendProfile = resolve; });
  await page.route("**/api/accounts/me", async (route) => {
    await profileGate;
    await route.fulfill({ json: { displayName: "Hồ sơ tải chậm", phone: "", address: "Địa chỉ có sẵn" } });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Bộ truyện nổi bật" }).click();
  await page.getByRole("button", { name: "Thêm vào giỏ" }).click();
  await page.getByRole("button", { name: /Giỏ hàng/ }).click();
  await expect(page).toHaveURL(/\/gio-hang$/);
  await page.getByRole("button", { name: "Đăng nhập để đặt hàng" }).click();
  await submitLogin(page, "reader");

  try {
    await expect(page.getByRole("heading", { name: "Giỏ hàng" })).toBeVisible();
    await expect(page.getByLabel("Số lượng")).toHaveValue("1");
    await page.getByLabel("Người nhận").fill("Người nhận đã nhập");
  } finally {
    sendProfile();
  }
  await expect(page.getByLabel("Địa chỉ đã lưu")).toHaveValue("Địa chỉ có sẵn");
  await expect(page.getByLabel("Người nhận")).toHaveValue("Người nhận đã nhập");
  await page.getByLabel("Điện thoại").fill("0900000000");
  const online = page.getByRole("radio", { name: "Thanh toán trực tuyến (Mã QR chuyển khoản)", exact: true });
  await online.check();
  await page.getByRole("button", { name: "Khám phá", exact: true }).click();
  await page.goBack();
  await expect(page.getByLabel("Người nhận")).toHaveValue("Người nhận đã nhập");
  await expect(online).toBeChecked();
  const keys = [];
  await page.route("**/api/orders", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length === 1) return route.fulfill({ status: 401 });
    return route.fulfill({ json: { status: "OUT_OF_STOCK" } });
  });
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Phiên đăng nhập đã hết hạn");
  await submitLogin(page, "reader");
  await expect(page.getByLabel("Người nhận")).toHaveValue("Người nhận đã nhập");
  await expect(page.getByLabel("Điện thoại")).toHaveValue("0900000000");
  await expect(online).toBeChecked();
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("không đủ hàng");
  await expect(page.getByLabel("Số lượng")).toHaveValue("1");
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
});

test("Cửa hàng vẫn hiển thị khi yêu cầu tra phiên bị lỗi", async ({ page }) => {
  await page.route("**/api/auth/me", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Bộ truyện nổi bật" })).toBeVisible();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("Mở trực tiếp bộ truyện, quay lại tìm kiếm và dùng trên màn hình hẹp", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto("/");
  await page.getByRole("button", { name: "Khám phá kệ truyện", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kệ truyện" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole("combobox", { name: "Tìm truyện" }).fill("thu vien luc khong gio");
  await page.getByRole("button", { name: /Thư viện lúc không giờ/ }).click();
  await expect(page).toHaveURL(/\/truyen\/\d+$/);
  await expect(page.getByRole("heading", { name: "Thư viện lúc không giờ", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("combobox", { name: "Tìm truyện" })).toHaveValue("thu vien luc khong gio");
  await page.goForward();
  await page.reload();
  await expect(page.getByRole("button", { name: "Thêm vào giỏ" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
