import { expect, test } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => expect(page.getByRole("heading", { name, level: 1, exact: true })).toBeVisible();
const admin = { id: "self", displayName: "Quản lý", email: "boss@example.test", role: "admin", active: true };
const books = [{ id: 42, title: "Đảo bí ẩn", author: "Hạ An", genre: "Phiêu lưu", available: 3, price: 50000 }];

async function setup(page, tab = "overview") {
  const users = Array.from({ length: 21 }, (_, i) => ({
    id: "u" + i, email: "user" + i + "@example.test", displayName: "Độc giả " + String(i).padStart(2, "0"), role: "customer", active: true,
  }));
  users.push({ ...admin });
  const genreRows = [
    { id: 1, name: "Phiêu lưu", description: "Hành trình kỳ thú", active: true, bookCount: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" },
    ...Array.from({ length: 11 }, (_, i) => ({
      id: i + 2, name: "Thể loại " + String(i + 2).padStart(2, "0"), description: "Mô tả " + (i + 2), active: true, bookCount: 0,
      createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    })),
  ];
  const data = {
    "auth/me": admin, "admin/users": users, catalog: books, "admin/promotions": [], "vouchers/admin": [],
    "catalog/genres": genreRows.filter(g => g.active),
    "catalog/genres/admin": genreRows,
    "assistant/documents": [{ id: "book-42", title: "Đảo bí ẩn", source: "Danh mục", body: "Sách phiêu lưu", version: 1 }],
    "assistant/settings": { enabled: true, hasApiKey: true, chromaDocsCount: 5, llmModel: "demo", temperature: 0.3, maxTokens: 400 },
    "catalog/stock-logs": Array.from({ length: 21 }, (_, i) => ({
      id: i + 1, bookId: 42, skuId: 58, orderId: "DH-full-" + i, type: "CANCEL_RESTORE", performedBy: "system",
      quantity: 0, stockAfter: 10, note: "Order cancelled", createdAt: "2026-01-01T03:00:00Z",
    })),
  };
  const state = { writes: [], errors: [], stale: false };
  page.on("pageerror", error => state.errors.push(error.message));
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice(5);
    const method = request.method();
    if (path === "catalog/stock-logs") expect(url.search).toBe("?limit=200");
    if (method === "GET") {
      if (!(path in data)) return route.fulfill({ status: 404 });
      return route.fulfill({ json: data[path] });
    }
    const body = request.postDataJSON();
    state.writes.push({ method, path, body });
    if (path === "admin/assistant/ask") {
      if (body.question === "Từ chối") return route.fulfill({ json: { refused: true, answer: "Không thể trả lời", intent: "GENERAL" } });
      return route.fulfill({ json: { intent: "REVENUE", metrics: { todayRevenue: 1234000, totalOrders: 7 }, answer: "Báo cáo" } });
    }
    if (path === "assistant/settings") return route.fulfill({ json: { ...data[path], ...body } });
    if (path.startsWith("catalog/genres")) {
      const [, gid, gcmd] = path.match(/^catalog\/genres(?:\/([^/]+))?(?:\/(.+))?$/) || [];
      if (!gid) {
        const item = {
          id: genreRows.length + 100, name: body.name, description: body.description, active: true, bookCount: 0,
          createdAt: "2026-01-02T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z",
        };
        genreRows.push(item);
        data["catalog/genres"] = genreRows.filter(g => g.active);
        return route.fulfill({ status: 201, json: item });
      }
      const item = genreRows.find(g => String(g.id) === gid);
      if (!item) return route.fulfill({ status: 404 });
      if (method === "DELETE") {
        genreRows.splice(genreRows.indexOf(item), 1);
        data["catalog/genres"] = genreRows.filter(g => g.active);
        return route.fulfill({ status: 204 });
      }
      if (gcmd === "active") item.active = body.active;
      else Object.assign(item, body);
      data["catalog/genres"] = genreRows.filter(g => g.active);
      return route.fulfill({ json: item });
    }
    const [, collection, id, command] = path.match(/^(admin\/users|vouchers\/admin|admin\/promotions|assistant\/documents)(?:\/([^/]+))?(?:\/(.+))?$/) || [];
    if (!collection) return route.fulfill({ status: 404 });
    const rows = data[collection];
    if (!id) {
      const item = { ...body, id: collection === "assistant/documents" ? "doc-new" : "new", version: 1 };
      if (collection === "admin/promotions") Object.assign(item, { status: "DRAFT", effectiveStatus: "DRAFT", usedCount: 0 });
      if (collection === "admin/users") item.active = true;
      rows.push(item);
      return route.fulfill({ json: item });
    }
    const item = rows.find(row => String(row.id) === id);
    if (method === "DELETE") {
      rows.splice(rows.indexOf(item), 1);
      return route.fulfill({ status: 204 });
    }
    if (command === "reset-password" || command === "distribute") return route.fulfill({ json: {} });
    if (method === "PUT" && state.stale) {
      state.stale = false;
      return route.fulfill({ status: 409, json: { message: "STALE_VERSION" } });
    }
    if (command === "activate" || command === "pause") {
      item.status = item.effectiveStatus = command === "activate" ? "ACTIVE" : "PAUSED";
      item.version++;
    } else Object.assign(item, body);
    return route.fulfill(collection === "assistant/documents" ? { status: 204 } : { json: item });
  });
  await page.goto("/quan-tri?tab=" + tab);
  return state;
}

test("account paging, filters, creation, name editing, lock, reset and self protection", async ({ page }) => {
  const state = await setup(page, "accounts");
  const main = page.getByRole("main");
  await expect(main.locator("tbody tr")).toHaveCount(10);
  await button(page, "Trang sau").click();
  await expect(main.locator(".portal-pagination-summary")).toContainText("11–20");
  await main.getByRole("searchbox").fill("doc gia 20");
  await expect(main.locator("tbody tr")).toHaveCount(1);
  await button(main, "Xem chi tiết").click();
  await heading(page, "Chi tiết tài khoản");
  await button(main, "Chỉnh sửa").click();
  await main.getByLabel("Tên hiển thị").fill("Nguyễn An");
  await main.getByLabel("Vai trò").selectOption("staff");
  await button(main, "Lưu thay đổi").click();
  await heading(page, "Chi tiết tài khoản");
  expect(state.writes.at(-1)).toEqual({ method: "PATCH", path: "admin/users/u20", body: { displayName: "Nguyễn An", role: "staff" } });
  await button(main, "Khóa tài khoản").click();
  await button(page.getByRole("dialog"), "Khóa tài khoản").click();
  await expect(button(main, "Mở khóa tài khoản")).toBeVisible();
  expect(state.writes.at(-1).body).toEqual({ active: false });
  await button(main, "Đặt lại mật khẩu").click();
  await main.getByLabel("Mật khẩu mới", { exact: true }).fill("password1");
  await main.getByLabel("Xác nhận mật khẩu mới").fill("password1");
  await button(main, "Xác nhận đặt lại mật khẩu").click();
  await heading(page, "Chi tiết tài khoản");
  expect(state.writes.at(-1).body).toEqual({ newPassword: "password1" });
  await button(main, "Quay lại danh sách").click();
  await expect(main.getByRole("searchbox")).toHaveValue("doc gia 20");
  await main.getByRole("searchbox").fill("boss");
  await button(main, "Xem chi tiết").click();
  await expect(button(main, "Khóa tài khoản")).toBeDisabled();
  await button(main, "Chỉnh sửa").click();
  await expect(main.getByLabel("Vai trò")).toBeDisabled();
  await main.getByLabel("Tên hiển thị").fill("Mai");
  await button(main, "Lưu thay đổi").click();
  await expect(page.locator(".portal-header .portal-user-name")).toHaveText("Mai");
  await button(main, "Quay lại danh sách").click();
  await button(main, "Tạo tài khoản").click();
  await expect(main.locator("table")).toHaveCount(0);
  await main.getByLabel("Tên hiển thị").fill("Bình");
  await main.getByLabel("Địa chỉ email").fill("binh@example.test");
  for (const password of ["ệ".repeat(25), "password2"]) {
    await main.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await main.getByLabel("Xác nhận mật khẩu").fill(password);
    await button(main, "Tạo tài khoản").click();
    if (password.length === 25) await expect(main.getByRole("alert")).toContainText("72 byte");
  }
  await heading(page, "Chi tiết tài khoản");
  expect(state.writes.at(-1).body.role).toBe("customer");
  expect(state.errors).toEqual([]);
});

for (const timezoneId of ["UTC", "Asia/Ho_Chi_Minh"]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test("campaign targets, Vietnam dates, pause before edit and stale version", async ({ page }) => {
      const state = await setup(page);
      await button(page, "Tạo chiến dịch khuyến mãi").click();
      await heading(page, "Tạo chiến dịch");
      await page.getByLabel("Tên chiến dịch").pressSequentially("Mùa hè");
      await page.getByLabel("Bắt đầu áp dụng").fill("2028-05-01T10:00");
      await page.getByLabel("Kết thúc áp dụng").fill("2028-06-01T10:00");
      await expect(page.getByRole("checkbox")).not.toBeChecked();
      await page.getByRole("searchbox").fill("dao bi an");
      await page.getByRole("checkbox", { name: /Đảo bí ẩn/ }).check();
      await button(page, "Lưu bản nháp").click();
      await heading(page, "Chi tiết chiến dịch");
      expect(state.writes[0].body).toMatchObject({ startAt: "2028-05-01T03:00:00.000Z", targets: [{ targetType: "BOOK", targetValue: "42" }] });
      await expect(page.getByRole("main")).toContainText("Bản nháp");
      for (const label of ["Kích hoạt chiến dịch", "Tạm dừng để chỉnh sửa"]) {
        await button(page, label).click();
        await button(page.getByRole("dialog"), label).click();
      }
      await expect(page.getByLabel("Bắt đầu áp dụng")).toHaveValue("2028-05-01T10:00");
      await page.getByLabel("Tên chiến dịch").fill("Mùa thu");
      state.stale = true;
      await button(page, "Lưu thay đổi").click();
      await expect(page.getByRole("alert")).toContainText("tải lại để so sánh");
      await expect(page.getByLabel("Tên chiến dịch")).toHaveValue("Mùa thu");
      await button(page, "Lưu thay đổi").click();
      await heading(page, "Chi tiết chiến dịch");
      expect(state.writes.at(-1)).toMatchObject({ method: "PUT", body: { version: 3, name: "Mùa thu" } });
      await expect(button(page, "Tiếp tục chiến dịch")).toBeVisible();
      expect(state.errors).toEqual([]);
    });
  });
}

test("voucher terms are read-only, status and distribution use distinct endpoints", async ({ page }) => {
  const state = await setup(page, "vouchers");
  const main = page.getByRole("main");
  await button(main, "Tạo mã giảm giá").click();
  await heading(page, "Tạo mã giảm giá");
  await main.getByLabel("Mã giảm giá", { exact: true }).pressSequentially("thu25");
  await main.getByLabel("Ai được dùng mã?").selectOption("PRIVATE");
  await main.getByLabel("Bắt đầu áp dụng").fill("2030-01-01T02:00");
  await main.getByLabel("Kết thúc áp dụng").fill("2030-01-02T02:00");
  await button(main, "Tạo mã").click();
  await heading(page, "Chi tiết mã giảm giá");
  expect(state.writes[0].body).toMatchObject({ code: "THU25", visibility: "PRIVATE", startDate: "2029-12-31T19:00:00.000Z" });
  await expect(main).toContainText("Chỉ khách được cấp mã");
  await expect(main).toContainText("Chưa đến ngày áp dụng");
  await expect(main.locator("input")).toHaveCount(0);
  await button(main, "Thay đổi trạng thái mã").click();
  await button(main, "Tắt mã giảm giá").click();
  await button(page.getByRole("dialog"), "Xác nhận").click();
  await heading(page, "Chi tiết mã giảm giá");
  expect(state.writes[1]).toEqual({ path: "vouchers/admin/new/active", method: "PATCH", body: { active: false } });
  await button(main, "Cấp mã cho khách hàng").click();
  await main.getByRole("searchbox").fill("doc gia 05");
  await main.getByRole("radio").check();
  await button(main, "Cấp mã").click();
  await expect(page.getByRole("dialog")).toContainText("user5@example.test");
  await button(page.getByRole("dialog"), "Xác nhận cấp mã").click();
  await heading(page, "Chi tiết mã giảm giá");
  expect(state.writes[2]).toEqual({ path: "vouchers/admin/new/distribute", method: "POST", body: { owner: "u5" } });
  expect(state.writes.some(req => req.method === "PUT")).toBe(false);
  expect(state.errors).toEqual([]);
});

test("stock window, translated movement and full order ID on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await setup(page, "stock-logs");
  const main = page.getByRole("main");
  await expect(main).toContainText("Hiển thị tối đa 200 biến động gần nhất");
  await expect(main.locator("tbody tr")).toHaveCount(20);
  await button(main, "Trang sau").click();
  await expect(main.locator("tbody tr")).toHaveCount(1);
  await expect(main).toContainText("Đã hủy đơn");
  await expect(main).toContainText("Đảo bí ẩn");
  await expect(main).not.toContainText("CANCEL_RESTORE");
  expect(await main.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(375);
  await button(main, "Xem chi tiết").click();
  await expect(main).toContainText("DH-full-20");
  await expect(button(main, "Sao chép mã đơn hàng")).toBeVisible();
  await button(main, "Quay lại danh sách").click();
  await expect(main.locator("tbody tr")).toHaveCount(1);
  await main.getByRole("searchbox").fill("dao bi an");
  await expect(main.locator("tbody tr")).toHaveCount(20);
});

test("document ownership, optional source, update, delete and safe settings payload", async ({ page }) => {
  const state = await setup(page, "ai");
  const main = page.getByRole("main");
  await button(main, "Xem chi tiết").click();
  await expect(main).toContainText("Từ danh mục sách");
  await expect(button(main, "Xóa tài liệu")).toHaveCount(0);
  await button(main, "Quay lại danh sách").click();
  await button(main, "Thêm tài liệu").click();
  await main.getByLabel("Tiêu đề tài liệu").fill("Hướng dẫn");
  await main.getByLabel("Nguồn tài liệu").fill("");
  await main.getByLabel("Nội dung tài liệu").fill("Nội dung");
  await button(main, "Lưu tài liệu").click();
  await heading(page, "Chi tiết tài liệu");
  expect(state.writes[0].body.source).toBe("Nhà sách Conan");
  await button(main, "Chỉnh sửa").click();
  await main.getByLabel("Nội dung tài liệu").fill("Đã sửa");
  await button(main, "Lưu tài liệu").click();
  await expect(main).toContainText("Đã sửa");
  await button(main, "Xóa tài liệu").click();
  await button(page.getByRole("dialog"), "Xóa tài liệu").click();
  await button(main, "Cài đặt trợ lý AI").click();
  await expect(main.getByLabel("Khóa truy cập dịch vụ AI")).toHaveValue("");
  await button(main, "Lưu cài đặt").click();
  await heading(page, "Tài liệu cho trợ lý AI");
  expect(state.writes.map(req => req.method)).toEqual(["POST", "PUT", "DELETE", "PUT"]);
  expect(state.writes.at(-1).body).toEqual({ provider: "openai", enabled: true, llmApiUrl: "", llmModel: "demo", temperature: 0.3, maxTokens: 400, systemNote: "" });
  expect(state.errors).toEqual([]);
});

test("business query labels metrics and clears the old result on refusal", async ({ page }) => {
  await setup(page, "business-ai");
  const main = page.getByRole("main");
  await button(main, "Doanh thu hôm nay").click();
  await main.getByText(/Xem bảng số liệu/).click();
  await expect(main.locator("table")).toContainText("1.234.000");
  await expect(main.locator("table")).toContainText("Tổng số đơn");
  await expect(main).not.toContainText("todayRevenue");
  await main.getByRole("textbox").fill("Từ chối");
  await button(main, "Tra cứu").click();
  await expect(main).toContainText("Ngoài phạm vi tra cứu");
  await expect(main.locator("table")).toHaveCount(0);
});

test("a dirty draft survives sidebar and browser Back cancellation", async ({ page }) => {
  await setup(page, "promotions");
  await button(page, "Tạo chiến dịch").click();
  await page.getByLabel("Tên chiến dịch").fill("Tháng mười");
  await button(page, "Tài khoản").click();
  await button(page, "Tiếp tục chỉnh sửa").click();
  await expect(page.getByLabel("Tên chiến dịch")).toHaveValue("Tháng mười");
  await page.goBack();
  await button(page, "Tiếp tục chỉnh sửa").click();
  await expect(page.getByLabel("Tên chiến dịch")).toHaveValue("Tháng mười");
  await button(page, "Quay lại danh sách").click();
  await button(page, "Bỏ thay đổi").click();
  await heading(page, "Chiến dịch khuyến mãi");
});

test("genre management separates list, create, detail, edit, hide/show and protects in-use deletion", async ({ page }) => {
  const state = await setup(page, "genres");
  const main = page.getByRole("main");
  await heading(page, "Thể loại truyện");
  await expect(main.locator("tbody tr")).toHaveCount(10);
  await button(page, "Trang sau").click();
  await expect(main.locator(".portal-pagination-summary")).toContainText("11–12");

  // Create new genre on separate screen
  await button(main, "Thêm thể loại").click();
  await heading(page, "Thêm thể loại");
  await main.getByLabel("Tên thể loại").fill("Tiên hiệp");
  await main.getByLabel("Mô tả ngắn (tùy chọn)").fill("Truyện tu luyện giả tưởng");
  await button(main, "Tạo thể loại").click();
  await heading(page, "Chi tiết thể loại");
  await expect(main).toContainText("Tiên hiệp");

  // Edit genre on separate screen
  await button(main, "Chỉnh sửa").click();
  await heading(page, "Chỉnh sửa thể loại");
  await main.getByLabel("Tên thể loại").fill("Huyền huyễn");
  await button(main, "Lưu thay đổi").click();
  await heading(page, "Chi tiết thể loại");
  await expect(main).toContainText("Huyền huyễn");

  // Hide and show genre
  await button(main, "Ẩn thể loại").click();
  await button(page.getByRole("dialog"), "Ẩn thể loại").click();
  await expect(button(main, "Hiển thị lại")).toBeVisible();

  // Delete unused genre -> back to list
  await button(main, "Xóa thể loại").click();
  await button(page.getByRole("dialog"), "Xóa thể loại").click();
  await heading(page, "Thể loại truyện");

  // In-use genre cannot be deleted
  await main.getByRole("searchbox").fill("phieu luu");
  await expect(main.locator("tbody tr")).toHaveCount(1);
  await button(main, "Xem chi tiết").click();
  await expect(button(main, "Xóa thể loại")).toBeDisabled();
  expect(state.writes.map(w => `${w.method} ${w.path}`)).toEqual([
    "POST catalog/genres",
    "PUT catalog/genres/112",
    "PATCH catalog/genres/112/active",
    "DELETE catalog/genres/112",
  ]);
  expect(state.errors).toEqual([]);
});
