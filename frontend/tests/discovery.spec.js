import { test, expect } from "@playwright/test";

const books = [
  { id: 1, title: "Thư viện lúc không giờ", genre: "Trinh thám", author: "Hạ An", price: 75000, available: 0 },
  { id: 2, title: "Mùa gió", genre: "Kỳ ảo", author: "Minh Chi", price: 40000, listPrice: 50000, salePercent: 20, available: 4 },
  { id: 3, title: "Sương đêm", genre: "Trinh thám", author: "Anh Thư", price: 30000, available: 1 },
  { id: 4, title: "Bên kia sông", genre: "Tình cảm", author: "Hoài An", price: null, available: 0 },
];

const variant = { id: 12, volume: 2, edition: "Bìa mềm", price: 40000, available: 4 };
const reader = { id: "demo", displayName: "Bạn đọc", role: "customer", email: "demo@example.test" };

test.beforeEach(async ({ page }) => {
  let signedIn = true;
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "auth/logout") signedIn = false;
    if (path === "auth/me" && !signedIn) return route.fulfill({ status: 401 });
    const responses = {
      "auth/me": reader,
      "auth/logout": {},
      "accounts/me": { displayName: reader.displayName, phone: "0900000000", address: "" },
      "vouchers/claim/BOOK": { code: "BOOK" },
      catalog: books,
      "catalog/2": { ...books[1], variants: [variant] },
    };
    return route.fulfill({ json: responses[path] ?? [] });
  });
});

for (const width of [375, 768, 1280]) {
  test(`Shelf controls, skip link and loading state at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    let release;
    const ready = new Promise((resolve) => { release = resolve; });
    await page.route("**/api/catalog", async (route) => {
      await ready;
      await route.fulfill({ json: books });
    });
    await page.goto("/");
    const skeleton = page.getByRole("status", { name: "Đang tải kệ truyện" });
    try {
      await expect(skeleton).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Chuyển tới nội dung chính" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();
    } finally {
      release();
    }
    await expect(skeleton).toBeHidden();
    const sort = page.getByRole("combobox", { name: "Sắp xếp" });
    const titles = page.locator(".tile-title");
    for (const [label, order] of [
      ["Giá thấp → cao", [2, 1, 0, 3]],
      ["Giá cao → thấp", [0, 1, 2, 3]],
      ["Đang khuyến mãi", [1, 0, 2, 3]],
      ["Sẵn hàng", [1, 2, 0, 3]],
      ["Mặc định", [0, 1, 2, 3]],
    ]) {
      await sort.selectOption({ label });
      await expect(titles).toHaveText(order.map((index) => books[index].title));
    }
    await page.getByRole("button", { name: "Chỉ hiện còn hàng" }).click();
    await expect(page.locator(".result-count")).toHaveText("2 bộ truyện");
    await page.getByRole("button", { name: "Tình cảm", exact: true }).click();
    await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
    await expect(titles).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("Assistant renders grounded answers and adds the selected edition only", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  let release;
  const ready = new Promise((resolve) => { release = resolve; });
  await page.route("**/api/assistant/ask", async (route) => {
    await ready;
    await route.fulfill({ json: {
      mode: "rag-llm", confidenceScore: 0.93, actions: [{ type: "SEARCH", genre: "Kỳ ảo" }], sources: ["Danh mục"],
      answer: "Hai lựa chọn cho bạn\n• Truyện kỳ ảo\n• Truyện trinh thám\nBạn thích bộ nào?",
      recommendedProducts: [
        { ...variant, bookTitle: books[1].title, bookId: 2, variantId: 12, listPrice: 50000, promoted: true },
        { title: books[0].title, bookId: 1, variantId: 2, available: 0, price: 75000 },
      ],
    } });
  });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Trợ lý Conan" });
  await toggle.click();
  await expect(page.getByLabel("Câu hỏi")).toBeFocused();
  await page.getByRole("button", { name: /Gợi ý truyện dưới/ }).click();
  try {
    await expect(page.locator(".typing-dots i")).toHaveCount(3);
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await toggle.click();
  } finally {
    release();
  }
  const log = page.getByRole("log");
  await expect(log).toContainText("RAG + LLM · 93%");
  await expect(log.getByRole("listitem")).toHaveCount(2);
  const product = log.getByRole("article", { name: books[1].title });
  await expect(product).toContainText("Tập 2 · Bìa mềm");
  await expect(product).toContainText("Còn 4 cuốn");
  await expect(product.locator("del")).toContainText("50.000");
  await expect(product).toContainText("-20%");
  await expect(log.getByRole("article", { name: books[0].title }).getByText("Thêm vào giỏ")).toBeDisabled();
  expect(await log.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await product.getByRole("button", { name: "Thêm vào giỏ" }).click();
  await expect(page.getByRole("button", { name: "Giỏ hàng 1" })).toBeVisible();
  await expect(page.locator(".toast")).toContainText("Đã thêm vào giỏ hàng");
  await page.getByRole("button", { name: "Đóng thông báo" }).click();
  await expect(page.locator(".toast")).toHaveCount(0);
  await product.getByRole("button", { name: "Xem chi tiết" }).click();
  await expect(page).toHaveURL(/\/truyen\/2$/);
  await expect(log).toBeHidden();
  await expect(page.getByRole("heading", { name: "Mùa gió" })).toBeVisible();
  await page.getByRole("button", { name: /Giỏ hàng/ }).click();
  await expect(page.getByLabel("Số lượng")).toHaveValue("1");
  await expect(page.locator(".cart-line")).toContainText("Tập 2 · Bìa mềm");
  await page.getByRole("link", { name: /Thanh toán/ }).click();
  await expect(page.locator(".checkout-steps [aria-current=step]")).toContainText("Thanh toán");
  await expect(page.getByRole("radio")).toHaveCount(2);
});

test("Profile, wallet and logout feedback preserve a single inline save status", async ({ page }) => {
  await page.goto("/tai-khoan");
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page.getByRole("status")).toHaveText("Đã lưu hồ sơ.");
  await expect(page.locator(".toast-stack")).toContainText("Đã lưu hồ sơ.");
  await page.getByRole("tab", { name: "Hồ sơ cá nhân" }).press("ArrowRight");
  await page.getByLabel("Nhập mã voucher để lưu").fill("BOOK");
  await page.getByRole("button", { name: "Lưu mã" }).click();
  await expect(page.locator(".toast-stack")).toContainText("Đã lưu mã BOOK vào ví.");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.locator(".toast-stack")).toContainText("Đã đăng xuất.");
});

test("Copying an order code keeps the delivery progress and detail selectors intact", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const order = { id: "1234", orderCode: "CONAN-1234", status: "SHIPPED", payment: "COD", total: 40000, items: [] };
  await page.route("**/api/orders", (route) => route.fulfill({ json: [order] }));
  await page.route("**/api/orders/1234", (route) => route.fulfill({ json: order }));
  await page.goto("/don-hang");
  await page.getByRole("button", { name: "Xem chi tiết đơn 1234" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText("Đang giao");
  const stepTops = await page.locator(".order-progress li").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(stepTops).toHaveLength(4);
  expect(new Set(stepTops).size).toBe(1);
  await page.getByRole("button", { name: "Sao chép mã đơn" }).click();
  await expect(page.locator(".toast-stack")).toContainText("Đã sao chép mã đơn.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(order.orderCode);
});
