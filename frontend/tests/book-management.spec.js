import { test, expect } from "@playwright/test";

const cover = "https://books.example.test/cover.webp";
const broken = "https://books.example.test/broken.webp";
const basic = { title: "Lá thư mùa hạ", author: "Kim Anh", genre: "Học đường", description: "Một lá thư thất lạc." };

async function mockCatalog(page, role = "admin") {
  const state = { writes: [], book: null, failSku: false, extra: [] };
  await page.route("https://books.example.test/**", (route) =>
    route.request().url() === broken ? route.abort() : route.fulfill({ path: "public/media/conan-editorial-hero.webp" }));
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(5);
    const method = request.method();
    if (path === "auth/me" && !role) return route.fulfill({ status: 401, json: {} });
    if (path === "auth/me") return route.fulfill({ json: { id: 7, displayName: "Kim", role } });
    if (!path.startsWith("catalog")) return route.fulfill({ json: [] });
    if (method !== "GET") {
      const body = request.postDataJSON();
      state.writes.push({ method, path, body });
      if (method === "DELETE") {
        state.book = null;
        return route.fulfill({ status: 204 });
      }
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
        if (state.conflict) {
          state.conflict = false;
          variant.on_hand = 5;
          variant.available = 5;
          return route.fulfill({ status: 409, json: { message: "Kho đã thay đổi." } });
        }
        variant.on_hand += body.delta;
        variant.available += body.delta;
        variant.listPrice = body.price;
        variant.salePercent = body.salePercent;
        variant.price = body.price * (100 - body.salePercent) / 100;
        return route.fulfill({ json: { available: variant.available } });
      }
    }
    if (path === "catalog/genres" && method === "GET") {
      return route.fulfill({ json: [
        { id: 1, name: "Trinh thám", active: true, bookCount: 1 },
        { id: 2, name: "Kỳ ảo", active: true, bookCount: 1 },
        { id: 3, name: "Học đường", active: true, bookCount: 0 },
        { id: 4, name: "Đời thường", active: true, bookCount: 0 },
      ] });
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
      return route.fulfill({ json: [...books, ...state.extra] });
    }
    if (method === "GET" && state.failRead) return route.fulfill({ status: 503, json: { message: "Chưa tải được." } });
    return route.fulfill({ json: state.book });
  });
  return state;
}

const button = (page, name) => page.getByRole("button", { name, exact: true });
const imageFile = "public/media/conan-fiction-covers.webp";
const heroFile = "public/media/conan-editorial-hero.webp";
const title = (page, name) => page.getByRole("heading", { name, level: 1, exact: true });

async function checkPortal(page) {
  await expect(page.locator('a[href="/"], a[href^="/truyen"], a[target="_blank"]')).toHaveCount(0);
  await expect(page.getByText("Xem trên cửa hàng")).toHaveCount(0);
  expect(await page.locator(".ops").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function openManager(page, role = "admin") {
  const state = await mockCatalog(page, role);
  await page.goto(role === "staff" ? "/nha-sach" : "/quan-tri");
  if (page.viewportSize().width <= 960) await page.locator(".portal-menu-btn").click();
  await page.getByRole("navigation").getByRole("button", { name: "Bộ truyện và kho" }).click();
  await expect(title(page, "Bộ truyện và kho")).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Hết hàng");
  await expect(page.getByLabel("Tên bộ truyện")).toHaveCount(0);
  await checkPortal(page);
  return state;
}

async function startBook(page) {
  await button(page, "Thêm bộ truyện").click();
  await expect(title(page, "Thêm bộ truyện")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Thêm phiên bản đầu tiên" })).not.toBeChecked();
  await page.getByLabel("Tên bộ truyện").fill(basic.title);
  await page.getByRole("combobox", { name: "Thể loại", exact: true }).selectOption(basic.genre);
  await page.getByLabel("Tác giả").fill(basic.author);
  await page.getByLabel("Mô tả").fill(basic.description);
}

test("Admin searches, creates a discounted book with five image slots and checks it as a guest", async ({ page, browser }) => {
  const state = await openManager(page);
  await page.getByRole("searchbox").fill("mua gio");
  await expect(page.getByRole("table")).toContainText("Chưa có phiên bản");
  await expect(page.getByRole("table")).not.toContainText("Hết hàng");
  await button(page, "Xóa bộ lọc").click();
  await startBook(page);
  await page.getByLabel("Ảnh bìa (URL HTTPS)").fill(cover);
  await page.getByLabel("Thêm phiên bản đầu tiên").check();
  await button(page, "Tạo bộ truyện").click();
  expect(state.writes).toHaveLength(0);
  await page.getByLabel("Giá niêm yết (₫)").fill("50000");
  await page.getByLabel("Số cuốn ban đầu").fill("7");
  await page.getByLabel("Mức giảm riêng (%)").fill("20");
  const card = page.locator(".store-card");
  await expect(card.locator("img")).toHaveAttribute("src", cover);
  await expect(card).toContainText("40.000");
  await expect(card).toContainText("-20%");
  await expect(card).toContainText("Còn 7 cuốn");
  await page.locator(".preview-editor summary").click();
  await expect(page.locator(".preview-slot")).toHaveCount(5);
  await expect(page.locator('.preview-editor input:not([type="file"]), .preview-editor textarea')).toHaveCount(0);
  await page.getByLabel("Chọn nhiều ảnh đọc thử").setInputFiles([heroFile, imageFile]);
  await expect(page.locator(".preview-count")).toHaveText("2/5 ảnh");
  await page.getByLabel("Tải ảnh Trang 3").setInputFiles(heroFile);
  await expect(page.locator(".store-preview")).toContainText("Đã tải 3/5 ảnh");
  await button(page, "Tạo bộ truyện").click();
  await expect(title(page, "Tập và tồn kho")).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Tập 1 · Bìa mềm");
  await checkPortal(page);
  expect(state.writes).toEqual([
    { method: "POST", path: "catalog", body: { ...basic, coverUrl: cover, previewJson: expect.any(String) } },
    { method: "POST", path: "catalog/31/variants", body: {
      volume: 1, edition: "Bìa mềm", price: 50000, quantity: 7, salePercent: 20,
    } },
  ]);
  const savedPreview = JSON.parse(state.book.previewJson);
  expect(savedPreview.pages).toHaveLength(3);
  for (const p of savedPreview.pages) {
    expect(p.imageUrl).toMatch(/^data:image\/(webp|jpeg);base64,/);
    expect(p.imageUrl.length).toBeLessThanOrEqual(120000);
  }
  const guest = await browser.newPage({ baseURL: new URL(page.url()).origin });
  const guestState = await mockCatalog(guest, null);
  guestState.book = state.book;
  await guest.goto("/");
  const tile = guest.locator(".tile").filter({ hasText: basic.title });
  await expect(tile.locator(".book-art--card img")).toHaveAttribute("src", cover);
  await expect(guest.locator(".tile .book-cover--illustrated")).toHaveCount(1);
  await expect(guest.locator(".tile .book-cover--type")).toContainText("Mùa gió");
  await tile.click();
  await expect(guest.locator(".book-art--detail img")).toHaveAttribute("src", cover);
  await expect(guest.locator(".purchase-summary")).toContainText("-20%");
  await guest.locator(".preview-trigger").click();
  const dialog = guest.getByRole("dialog");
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
  await guest.close();
});

test("Staff creates a book, adds a volume, adjusts stock and edits metadata separately", async ({ page }) => {
  const state = await openManager(page, "staff");
  await startBook(page);
  await page.getByLabel("Chọn tệp ảnh bìa").setInputFiles(imageFile);
  const image = page.locator(".store-card img");
  await expect(image).toHaveAttribute("src", /^data:image\/(webp|jpeg);base64,/);
  const url = await image.getAttribute("src");
  expect(url.length).toBeLessThanOrEqual(80000);
  await image.evaluate((img) => img.decode());
  const [width, height] = await image.evaluate((img) => [img.naturalWidth, img.naturalHeight]);
  expect(width).toBeLessThanOrEqual(420);
  expect(height).toBeLessThanOrEqual(600);
  await button(page, "Tạo bộ truyện").click();
  await expect(title(page, basic.title)).toBeVisible();
  await expect(page.locator(".store-preview")).toContainText("Đã tải 0/5 ảnh · 5 trang dùng minh họa tự động");
  expect(state.writes).toHaveLength(1);
  expect(state.book.coverUrl).toBe(url);
  await button(page, "Tập và tồn kho").click();
  await button(page, "Thêm tập hoặc phiên bản").click();
  await page.getByLabel("Số tập").fill("2");
  await page.getByLabel("Tên phiên bản").fill("Đặc biệt");
  await page.getByLabel("Giá niêm yết (₫)").fill("10000");
  await page.getByLabel("Số cuốn ban đầu").fill("0");
  await page.getByLabel("Mức giảm riêng (%)").fill("10");
  await button(page, "Lưu phiên bản").click();
  await expect(page.getByRole("table")).toContainText("9.000");
  await button(page, "Điều chỉnh giá và kho").click();
  await expect(page.getByLabel("Giá niêm yết (₫)")).toHaveValue("10000");
  await page.getByLabel("Số cuốn tăng hoặc giảm").fill("1");
  await page.getByLabel("Mức giảm riêng của phiên bản (%)").fill("25");
  await expect(page.locator(".ops .notice")).toContainText("Sau điều chỉnh 1");
  await button(page, "Lưu điều chỉnh").click();
  await expect(page.getByRole("table")).toContainText("7.500");
  expect(state.writes[2].body).toEqual({ price: 10000, delta: 1, salePercent: 25, originalStock: 0 });
  await button(page, "Chỉnh sửa thông tin sách").click();
  await expect(page.getByRole("spinbutton")).toHaveCount(0);
  await button(page, "Xóa ảnh bìa").click();
  await button(page, "Lưu thay đổi").click();
  await expect(title(page, basic.title)).toBeVisible();
  expect(state.writes[3]).toEqual({ method: "PUT", path: "catalog/31", body: { ...basic, coverUrl: null, previewJson: null } });
});

test("A failed first volume keeps the entire draft and never creates the book twice", async ({ page }) => {
  const state = await openManager(page);
  await startBook(page);
  state.failSku = true;
  await page.getByLabel("Thêm phiên bản đầu tiên").check();
  await page.getByLabel("Giá niêm yết (₫)").fill("45000");
  await page.getByLabel("Tên phiên bản").fill("Giới hạn");
  await button(page, "Tạo bộ truyện").click();
  await expect(page.getByRole("alert")).toContainText("Đã tạo bộ truyện");
  await expect(page.getByLabel("Giá niêm yết (₫)")).toHaveValue("45000");
  await expect(page.getByLabel("Tên phiên bản")).toHaveValue("Giới hạn");
  state.failSku = false;
  await button(page, "Lưu phiên bản").click();
  await expect(page.getByRole("table")).toContainText("45.000");
  expect(state.writes.map(write => write.path)).toEqual(["catalog", "catalog/31/variants", "catalog/31/variants"]);
  expect(state.writes[1].body).toEqual(state.writes[2].body);
});

test("Malformed preview data and broken covers fall back on a small screen", async ({ page }) => {
  const state = await mockCatalog(page, null);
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

test("Mobile preserves gaps, blocks save during compression, edits and clears images", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const state = await openManager(page);
  await startBook(page);
  await page.getByLabel("Thêm phiên bản đầu tiên").check();
  await page.getByLabel("Thêm phiên bản đầu tiên").uncheck();
  await page.locator(".preview-editor summary").click();
  await page.evaluate(() => {
    const decode = window.createImageBitmap;
    window.createImageBitmap = file => new Promise(resolve => { window.resumeImage = () => resolve(decode.call(window, file)); });
  });
  await page.getByLabel("Tải ảnh Trang 5").setInputFiles(imageFile);
  await expect(button(page, "Tạo bộ truyện")).toBeDisabled();
  await page.evaluate(() => window.resumeImage());
  await expect(page.locator(".preview-count")).toHaveText("1/5 ảnh");
  await checkPortal(page);
  await button(page, "Tạo bộ truyện").click();
  await expect(title(page, basic.title)).toBeVisible();
  await checkPortal(page);
  expect(state.writes).toHaveLength(1);
  const pages = JSON.parse(state.book.previewJson).pages;
  expect(pages.slice(0, 4)).toEqual([{}, {}, {}, {}]);
  expect(pages[4].imageUrl).toMatch(/^data:image\/(webp|jpeg);base64,/);
  await button(page, "Quay lại danh sách").click();
  await button(page.getByRole("row").filter({ hasText: basic.title }), "Chỉnh sửa").click();
  await page.locator(".preview-editor summary").click();
  await expect(page.getByRole("img", { name: "Xem trước Trang 5" })).toBeVisible();
  await button(page, "Xóa ảnh Trang 5").click();
  await button(page, "Lưu thay đổi").click();
  await expect.poll(() => state.book.previewJson).toBeNull();
});

test("Legacy text and cover survive image changes, and leaving a draft requires confirmation", async ({ page }) => {
  const state = await mockCatalog(page, "staff");
  const sample = { chapter: "Chương cũ", quote: "Trích dẫn", pages: [{ caption: "Cảnh cũ", dialogue: "Xin chào", imageUrl: cover }] };
  state.book = { ...basic, id: 31, coverUrl: "/media/conan-fiction-covers.webp", previewJson: JSON.stringify(sample), variants: [] };
  await page.goto("/nha-sach?tab=books&view=edit&id=31");
  await page.locator(".preview-editor summary").click();
  await button(page, "Xóa tất cả").click();
  await button(page, "Quay lại chi tiết").click();
  await button(page, "Tiếp tục chỉnh sửa").click();
  await button(page, "Lưu thay đổi").click();
  await expect(title(page, basic.title)).toBeVisible();
  expect(state.writes[0].body.coverUrl).toBe("/media/conan-fiction-covers.webp");
  delete sample.pages[0].imageUrl;
  expect(JSON.parse(state.writes[0].body.previewJson)).toEqual(sample);
});

test("Book and volume pages are independent, stock conflicts refresh and failed reads never repeat a delta", async ({ page }) => {
  const state = await mockCatalog(page, "staff");
  state.extra = Array.from({ length: 8 }, (_, i) => ({ ...basic, title: "An " + i, id: i + 100 }));
  state.book = { ...basic, title: "Zeta", id: 31, variants: Array.from({ length: 11 }, (_, i) => ({
    id: i === 0 ? 42 : 100 + i, volume: 11 - i, edition: "Mới", price: 50000, on_hand: 2, held: 0, available: 2,
  })) };
  await page.goto("/nha-sach?tab=books");
  await button(page, "Trang sau").click();
  await button(page, "Tập và tồn kho").click();
  await button(page, "Trang sau").click();
  await button(page, "Điều chỉnh giá và kho").click();
  await page.getByLabel("Số cuốn tăng hoặc giảm").fill("2");
  state.conflict = true;
  await button(page, "Lưu điều chỉnh").click();
  await expect(page.getByRole("alert")).toContainText("Tồn kho đã thay đổi");
  await expect(page.locator(".ops .notice")).toContainText("Sau điều chỉnh 7");
  state.failRead = true;
  await button(page, "Lưu điều chỉnh").click();
  await expect(page.getByRole("alert")).toContainText("Chưa tải được");
  state.failRead = false;
  await button(page, "Tải lại số liệu").click();
  await expect(page.getByRole("table")).toContainText("Tập 11");
  expect(state.writes.map(w => w.body.originalStock)).toEqual([2, 5]);
  await button(page, "Quay lại danh sách").click();
  await button(page, "Xem chi tiết").click();
  await button(page, "Ẩn bộ truyện").click();
  await button(page.getByRole("dialog"), "Ẩn bộ truyện").click();
  await expect(title(page, "Bộ truyện và kho")).toBeVisible();
  await expect(page.getByRole("table")).not.toContainText("Zeta");
  expect(state.writes.at(-1).method).toBe("DELETE");
});
