import { test, expect } from "@playwright/test";

const reader = { id: "qr-reader", displayName: "Bạn đọc", role: "customer" };
const variant = { id: 15, volume: 1, edition: "Thường", price: 25000, available: 8 };
const book = { id: 3, title: "Conan", variants: [variant] };
const orderId = "1234abcd-0000-4000-8000-000000000001";

test("Checkout keys follow the shipping and payment payload, then the order opens with an offline QR", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 830 });
  await page.addInitScript(({ reader, book, variant }) => {
    const key = "conan-cart:" + reader.id;
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify([{
        ...variant, sku: variant.id, bookId: book.id, title: book.title, qty: 1,
      }]));
    }
  }, { reader, book, variant });

  const attempts = [];
  let order;
  let accept = false;
  const profile = {
    displayName: "Người trong hồ sơ",
    phone: "0900000000",
    address: "12 phố A, Phường Ba Đình, Hà Nội",
    addressDetails: { provinceCode: "01", wardCode: "00004", detail: "12 phố A" },
  };
  const responses = {
    "auth/me": reader,
    "accounts/me": profile,
    catalog: [],
    "catalog/3": book,
    "addresses/provinces": [
      { code: "01", name: "Hà Nội" }, { code: "79", name: "TP. Hồ Chí Minh" },
    ],
    "addresses/provinces/01/wards": [{ code: "00004", name: "Phường Ba Đình" }],
    "addresses/provinces/79/wards": [{ code: "26734", name: "Phường Bến Thành" }],
    "addresses/wards/00004/localities": [],
    "addresses/wards/26734/localities": [],
  };
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice("/api/".length);
    if (path === "orders/snapshot" && request.method() === "POST") {
      return route.fulfill({ json: { token: "mock-snap-token" } });
    }
    if (path === "orders" && request.method() === "POST") {
      const payload = request.postDataJSON();
      attempts.push({ payload, key: request.headers()["idempotency-key"] });
      if (!accept) return route.fulfill({ status: 503, json: { message: "Thử lại" } });
      order = {
        ...payload, id: orderId, owner: reader.id, status: "PENDING",
        address: "34 đường B, Phường Bến Thành, TP. Hồ Chí Minh",
        total: 50000, items: [{ ...payload.items[0], title: book.title, price: variant.price }],
      };
      return route.fulfill({ status: 201, json: order });
    }
    if (path === "orders/" + orderId) return route.fulfill({ json: order });
    return route.fulfill({ json: responses[path] ?? [] });
  });
  await page.route("https://img.vietqr.io/**", (route) => route.abort());

  await page.goto("/gio-hang");
  const recipient = page.getByLabel("Người nhận");
  const phone = page.getByLabel("Điện thoại");
  const province = page.getByLabel("Tỉnh/thành phố");
  const ward = page.getByLabel("Xã/phường/đặc khu");
  const detail = page.getByLabel("Địa chỉ chi tiết");
  const submit = page.getByRole("button", { name: "Đặt hàng", exact: true });
  await expect(recipient).toHaveValue(profile.displayName);
  await expect(phone).toHaveValue(profile.phone);
  await expect(province).toHaveValue("01");
  await expect(ward).toHaveValue("00004");
  await expect(detail).toHaveValue("12 phố A");

  async function failAttempt() {
    await submit.click();
    await expect(page.getByRole("alert")).toContainText("Thử lại");
  }
  await failAttempt();
  await failAttempt();
  expect(attempts[0].key).toBeTruthy();
  expect(attempts[1].key).toBe(attempts[0].key);

  await recipient.fill("  Người nhận mới  ");
  await failAttempt();
  await phone.fill("0911111111");
  await failAttempt();
  await province.selectOption("79");
  await expect(ward).toHaveValue("");
  await ward.selectOption("26734");
  await detail.fill("  34 đường B  ");
  await failAttempt();
  await page.getByLabel("Số lượng").fill("2");
  await failAttempt();
  expect(new Set(attempts.map(({ key }) => key)).size).toBe(5);

  await expect(page.getByRole("radio")).toHaveCount(2);
  await page.getByRole("radio", { name: "Thanh toán trực tuyến (Mã QR chuyển khoản)", exact: true }).check();
  accept = true;
  await submit.click();
  await expect(page).toHaveURL(new RegExp("/don-hang/" + orderId + "$"));
  expect(attempts.at(-1).key).not.toBe(attempts.at(-2).key);
  expect(attempts.at(-1).payload).toMatchObject({
    recipient: "Người nhận mới", phone: "0911111111", payment: "ONLINE", awaitPayment: true,
    addressDetails: { provinceCode: "79", wardCode: "26734", locality: "", detail: "34 đường B" },
    items: [{ sku: 15, qty: 2 }],
    snapshotToken: expect.any(String),
  });
  const qr = page.getByRole("region", { name: "Thanh toán qua mã QR" });
  await expect(qr.locator("svg")).toBeVisible();
  await expect(qr.locator("img")).toHaveAttribute("src", /MB-0388886868-compact2\.png\?amount=50000&addInfo=CONAN-1234ABCD/);
  await expect(qr).toContainText("MB Bank");
  await expect(qr).toContainText("NHA SACH CONAN");
  await qr.getByRole("button", { name: "Sao chép nội dung" }).click();
  await expect(qr.getByRole("status")).toContainText("Đã sao chép");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("CONAN-1234ABCD");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.reload();
  await expect(qr.locator("svg")).toBeVisible();
});
