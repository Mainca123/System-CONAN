import { test, expect } from "@playwright/test";

const cover = "https://books.example.test/cover.webp";
const scan = "https://books.example.test/page.webp";
const broken = "https://books.example.test/broken.webp";
const basic = { title: "Lá thư mùa hạ", author: "Kim Anh", genre: "Học đường", description: "Một lá thư thất lạc." };

async function mockCatalog(page, role = "admin") {
  const state = { writes: [], book: null, failSku: false };
  await page.route("https://books.example.test/**", (route) =>
    route.request().url() === broken ? route.abort() : route.fulfill({ path: "public/media/conan-editorial-hero.webp" }));
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(5);
    const method = request.method();
    if (path === "auth/me") return route.fulfill({ json: { id: 7, displayName: "Kim", role } });
    if (!path.startsWith("catalog")) return route.fulfill({ json: [] });
    if (method !== "GET") {
      const body = request.postDataJSON();
      state.writes.push({ method, path, body });
      if (path === "catalog") state.book = { ...body, id: 31, active: true, variants: [] };
      if (path === "catalog/31") Object.assign(state.book, body);
      if (path === "catalog/31/variants") {
        if (state.failSku) return route.fulfill({ status: 409, json: { message: "SKU chưa hợp lệ." } });
        state.book.variants.push({
          id: 42, volume: body.volume, edition: body.edition, listPrice: body.price,
          price: body.price * (100 - body.salePercent) / 100, salePercent: body.salePercent,
          on_hand: body.quantity, held: 0, available: body.quantity,
        });
      }
      if (path === "catalog/stock/42") {
        const variant = state.book.variants[0];
        variant.on_hand += body.delta;
        variant.available += body.delta;
        variant.listPrice = body.price;
        variant.salePercent = body.salePercent;
        variant.price = body.price * (100 - body.salePercent) / 100;
        return route.fulfill({ json: { available: variant.available } });
      }
    }
    if (path === "catalog" && method === "GET") {
      const books = [
        { id: 1, title: "Thư viện lúc không giờ", genre: "Trinh thám", author: "Hạ An", price: 75000, available: 0, coverUrl: broken },
        { id: 32, title: "Mùa gió", genre: "Kỳ ảo", author: "Minh Chi", price: null, available: 0 },
      ];
      if (state.book) {
        const { id, title, author, genre, coverUrl, variants } = state.book;
        const { price = null, available = 0, listPrice, salePercent } = variants[0] || {};
        books.unshift({ id, title, author, genre, coverUrl, price, available, listPrice, salePercent });
      }
      return route.fulfill({ json: books });
    }
    return route.fulfill({ json: state.book });
  });
  return state;
}

async function openManager(page, role = "admin") {
  const state = await mockCatalog(page, role);
  await page.goto(role === "staff" ? "/nha-sach" : "/quan-tri");
  await page.getByRole("navigation").getByRole("button", { name: /Quản lý sách/ }).click();
  await page.getByLabel("Tên bộ").fill(basic.title);
  await page.getByRole("textbox", { name: "Thể loại", exact: true }).fill(basic.genre);
  await page.getByLabel("Tác giả").fill(basic.author);
  await page.getByLabel("Mô tả").fill(basic.description);
  return state;
}

test("Admin creates a discounted book with a custom cover and uploaded preview page images", async ({ page }) => {
  const state = await openManager(page);
  await expect(page.locator(".admin-book-row").first()).toContainText("Hết hàng");
  await page.getByPlaceholder("Tìm nhanh bộ truyện…").fill("gió");
  await expect(page.locator(".admin-book-row")).toHaveCount(1);
  await expect(page.locator(".admin-book-row")).toContainText("Chưa có SKU");
  await page.getByLabel("Ảnh bìa (URL HTTPS)").fill(cover);
  await page.getByLabel("Giá bán mở bán (đ)").fill("50000");
  await page.getByLabel("Tồn kho ban đầu").fill("7");
  await page.getByLabel("Giảm giá (%)").fill("20");
  const card = page.locator(".store-card");
  await expect(card.locator("img")).toHaveAttribute("src", cover);
  await expect(card).toContainText("40.000");
  await expect(card).toContainText("-20%");
  await expect(card).toContainText("Còn 7 cuốn");
  await expect(page.locator(".book-checks .complete")).toHaveCount(4);
  await card.scrollIntoViewIfNeeded();
  await card.locator("img").evaluate((img) => img.decode());
  await page.locator(".preview-editor summary").click();
  // Pure image-only preview editor: no text inputs inside .preview-editor
  await expect(page.locator('.preview-editor input:not([type="file"])')).toHaveCount(0);
  await page.getByLabel("Chọn nhiều ảnh đọc thử").setInputFiles([
    "public/media/conan-editorial-hero.webp",
    "public/media/conan-fiction-covers.webp",
  ]);
  await expect(page.locator(".preview-count")).toHaveText("2/5 ảnh");
  await page.getByLabel("Tải ảnh Trang 3").setInputFiles("public/media/conan-editorial-hero.webp");
  await expect(page.locator(".preview-count")).toHaveText("3/5 ảnh");
  await expect(page.locator(".store-preview")).toContainText("Đã tải 3/5 ảnh");
  await page.getByRole("button", { name: "Lưu bộ truyện" }).click();
  await expect(page.locator(".stock")).toContainText("Có thể bán 7");
  expect(state.writes).toEqual([
    { method: "POST", path: "catalog", body: { ...basic, coverUrl: cover, previewJson: expect.any(String) } },
    { method: "POST", path: "catalog/31/variants", body: {
      volume: 1, edition: "Bìa mềm", price: 50000, quantity: 7, salePercent: 20,
    } },
  ]);
  const savedPreview = JSON.parse(state.book.previewJson);
  expect(savedPreview.pages).toHaveLength(3);
  for (let i = 0; i < 3; i += 1) {
    expect(savedPreview.pages[i].imageUrl).toMatch(/^data:image\/(webp|jpeg);base64,/);
    expect(savedPreview.pages[i].imageUrl.length).toBeLessThanOrEqual(120000);
  }
  const link = page.getByRole("link", { name: "Xem trên cửa hàng" });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("href", "/truyen/31");
  await page.goto("/");
  const tile = page.locator(".tile").filter({ hasText: basic.title });
  await expect(tile.locator(".book-art--card img")).toHaveAttribute("src", cover);
  await expect(page.locator(".tile .book-cover--illustrated")).toHaveCount(1);
  await expect(page.locator(".tile .book-cover--type")).toContainText("Mùa gió");
  await tile.click();
  await expect(page.locator(".book-art--detail img")).toHaveAttribute("src", cover);
  await expect(page.locator(".purchase-summary")).toContainText("-20%");
  await page.locator(".preview-trigger").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".book-art--mini img")).toHaveAttribute("src", cover);
  const page1Img = dialog.getByRole("img", { name: "Trang 1" });
  await expect(page1Img).toHaveAttribute("src", /^data:image\/(webp|jpeg);base64,/);
  await expect.poll(() => page1Img.evaluate((img) => img.naturalWidth > 0 && img.clientHeight > 0)).toBe(true);
  await dialog.getByRole("tab", { name: "Trang 2 – 3" }).click();
  const page2Img = dialog.getByRole("img", { name: "Trang 2" });
  const page3Img = dialog.getByRole("img", { name: "Trang 3" });
  await expect(page2Img).toHaveAttribute("src", /^data:image\/(webp|jpeg);base64,/);
  await expect(page3Img).toHaveAttribute("src", /^data:image\/(webp|jpeg);base64,/);
  await expect.poll(() => page3Img.evaluate((img) => img.naturalWidth > 0 && img.clientHeight > 0)).toBe(true);
  await dialog.getByRole("tab", { name: "Trang 4 – 5" }).click();
  await expect(dialog.locator(".book-page--left .manga-panel")).toHaveCount(3);
  await expect(dialog.locator(".book-page--right .manga-panel")).toHaveCount(2);
  await expect(dialog.locator(".book-page-num")).toHaveText(["TRANG 4", "TRANG 5"]);
  await expect(dialog.getByRole("button", { name: /Mua ngay/ })).toBeVisible();
});

test("Staff uploads a compact cover, saves without a price and adds and updates a discounted SKU", async ({ page }) => {
  const state = await openManager(page, "staff");
  await page.getByLabel("Chọn tệp ảnh bìa").setInputFiles("public/media/conan-fiction-covers.webp");
  const image = page.locator(".store-card img");
  await expect(image).toHaveAttribute("src", /^data:image\/(webp|jpeg);base64,/);
  const url = await image.getAttribute("src");
  expect(url.length).toBeLessThanOrEqual(80000);
  await image.evaluate((img) => img.decode());
  const [width, height] = await image.evaluate((img) => [img.naturalWidth, img.naturalHeight]);
  expect(width).toBeLessThanOrEqual(420);
  expect(height).toBeLessThanOrEqual(600);
  await page.getByRole("button", { name: "Lưu bộ truyện" }).click();
  await expect(page.getByRole("heading", { name: "Kho theo SKU" })).toBeVisible();
  expect(state.writes).toHaveLength(1);
  expect(state.book.coverUrl).toBe(url);
  expect(state.book.previewJson).toBeNull();
  await page.getByLabel("Tập", { exact: true }).fill("2");
  await page.getByLabel("Phiên bản", { exact: true }).fill("Đặc biệt");
  await page.getByLabel("Giá bán", { exact: true }).fill("10000");
  await page.getByLabel("Tồn đầu").fill("0");
  await page.getByLabel("Giảm giá (%)").fill("10");
  await page.getByRole("button", { name: "Thêm SKU" }).click();
  const row = page.locator(".stock");
  await expect(row).toContainText("9.000");
  await expect(row.getByLabel("Giá bán (đ)")).toHaveValue("10000");
  await page.getByLabel("Lượng điều chỉnh").fill("1");
  await row.getByLabel("Giảm giá (%)").fill("25");
  await page.getByRole("button", { name: "Cập nhật kho" }).click();
  await expect(page.getByText(/Có thể bán 1/)).toBeVisible();
  await expect(row).toContainText("7.500");
  expect(state.writes[2].body).toEqual({ price: 10000, delta: 1, salePercent: 25 });
  await page.getByRole("button", { name: "Xóa ảnh bìa" }).click();
  await page.getByRole("button", { name: "Lưu bộ truyện" }).click();
  await expect(page.getByRole("status")).toContainText("Đã cập nhật bộ truyện.");
  expect(state.writes[3]).toEqual({ method: "PUT", path: "catalog/31", body: { ...basic, coverUrl: null, previewJson: null } });
});

test("A failed first SKU can be retried without creating the book twice", async ({ page }) => {
  const state = await openManager(page);
  state.failSku = true;
  await page.getByLabel("Giá bán mở bán (đ)").fill("45000");
  await page.getByRole("button", { name: "Lưu bộ truyện" }).click();
  await expect(page.getByRole("alert")).toContainText("Đã lưu bộ truyện");
  await expect(page.getByLabel("Giá bán", { exact: true })).toHaveValue("45000");
  state.failSku = false;
  await page.getByRole("button", { name: "Thêm SKU" }).click();
  await expect(page.locator(".stock")).toContainText("45.000");
  expect(state.writes.map((write) => write.path)).toEqual(["catalog", "catalog/31/variants", "catalog/31/variants"]);
});

test("Malformed preview data and broken covers fall back on a small screen", async ({ page }) => {
  const state = await mockCatalog(page);
  state.book = { ...basic, id: 31, coverUrl: broken, previewJson: "{broken", variants: [] };
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/truyen/31");
  await expect(page.locator(".book-art--detail .book-cover--type")).toContainText(basic.title);
  await page.locator(".preview-trigger").click();
  await expect(page.locator(".manga-chapter-tag")).toHaveText("Chương 1 · Khởi đầu bất ngờ");
  await expect(page.locator(".manga-panel")).toHaveCount(3);
  await page.locator(".book-spread").evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.getByRole("tab", { name: "Trang 4 – 5" }).click();
  await expect(page.locator(".manga-panel")).toHaveCount(5);
  await expect(page.locator(".book-spread")).toHaveJSProperty("scrollTop", 0);
  expect(await page.locator(".book-spread").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("Draft mode skips the SKU and keeps page 5 image in place through editing on mobile", async ({ page }) => {
  const state = await openManager(page);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByLabel("Giá bán mở bán (đ)").fill("20000");
  await page.getByLabel(/Mở bán ngay/).uncheck();
  await page.locator(".preview-editor summary").click();
  await page.getByLabel("Tải ảnh Trang 5").setInputFiles("public/media/conan-fiction-covers.webp");
  await expect(page.locator(".preview-count")).toHaveText("1/5 ảnh");
  await page.locator(".store-card").scrollIntoViewIfNeeded();
  expect(await page.locator(".admin-catalogue").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "Lưu bộ truyện" }).click();
  await page.getByRole("button", { name: "Tạo bộ mới" }).click();
  expect(state.writes).toHaveLength(1);
  const pages = JSON.parse(state.book.previewJson).pages;
  expect(pages).toHaveLength(5);
  expect(pages.slice(0, 4)).toEqual([{}, {}, {}, {}]);
  expect(pages[4].imageUrl).toMatch(/^data:image\/(webp|jpeg);base64,/);
  await page.getByLabel("Bộ truyện", { exact: true }).selectOption("31");
  await expect(page.getByRole("heading", { name: "Kho theo SKU" })).toBeVisible();
  await page.locator(".preview-editor summary").click();
  await expect(page.getByRole("img", { name: "Xem trước Trang 5" })).toBeVisible();
  await page.getByRole("button", { name: "Xóa ảnh Trang 5" }).click();
  await expect(page.locator(".preview-count")).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu bộ truyện" }).click();
  await expect.poll(() => state.book.previewJson).toBeNull();
});
