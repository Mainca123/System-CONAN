import { test, expect } from "@playwright/test";
import { ensureReaders, login, root, writeHeader } from "./auth-fixture";

test.beforeAll(async ({ playwright }) => {
  await ensureReaders(playwright, "reader", "reader2");
});

async function fillStructuredAddress(page, detail) {
  await page.getByLabel("Tỉnh/thành phố", { exact: true }).selectOption("01");
  await page.getByLabel("Xã/phường/đặc khu", { exact: true }).selectOption("00004");
  await page.getByLabel("Thôn, ấp hoặc tổ dân phố").fill("Tổ dân phố 1");
  await page.getByLabel("Địa chỉ chi tiết").fill(detail);
}
test("Mua hàng, phân quyền, chống lặp và bảo toàn tồn kho", async ({
  browser,
  page,
  request,
}) => {
  const reader = await login(page, "reader");
  await page.getByRole("button", { name: "Khám phá", exact: true }).click();
  await page.getByRole("button", { name: "Bộ truyện nổi bật" }).click();
  await page.getByRole("button", { name: "Thêm vào giỏ" }).click();
  await page.getByRole("button", { name: "Xem giỏ hàng" }).click();
  await page.getByLabel("Người nhận").fill("Bạn đọc demo");
  await page.getByLabel("Điện thoại").fill("0900000000");
  await fillStructuredAddress(page, "Địa chỉ kiểm thử");
  const submitted = page.waitForResponse(
    (r) => r.url().endsWith("/api/orders") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  const newOrder = await (await submitted).json();
  await expect(
    page
      .locator("article")
      .filter({ hasText: newOrder.id })
      .getByRole("heading", { name: "Đã xác nhận" }),
  ).toBeVisible({ timeout: 45000 });
  expect(newOrder.address).toBe("Địa chỉ kiểm thử, Tổ dân phố 1, Phường Ba Đình, Thành phố Hà Nội");
  await expect(page).toHaveURL(new RegExp(`/don-hang/${newOrder.id}$`));
  await expect(page.getByText(newOrder.address, { exact: true })).toBeVisible();
  await expect(page.getByText("Khi nhận hàng (COD)", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Chi tiết đơn hàng" })).toBeVisible();
  await page.getByRole("button", { name: "Đơn hàng của tôi" }).click();
  await page.getByRole("button", { name: `Xem chi tiết đơn ${newOrder.id}` }).click();
  const adminPage = await browser.newPage(),
    otherPage = await browser.newPage();
  const admin = await login(adminPage, "manager"),
    other = await login(otherPage, "reader2");
  await adminPage.getByRole("button", { name: "Quản trị", exact: true }).click();
  await adminPage.getByRole("main").getByRole("button", { name: "Đơn hàng", exact: true }).click();
  const shipping = adminPage.locator("article").filter({ hasText: newOrder.id });
  await shipping.getByRole("button", { name: "Bắt đầu giao" }).click();
  await expect(shipping.getByRole("button", { name: "Đánh dấu đã giao" })).toBeVisible();
  await page.getByRole("button", { name: "Làm mới" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText("Đang giao");
  await otherPage.goto(root + "/don-hang/" + newOrder.id);
  await expect(otherPage.getByRole("alert")).toContainText("Không tìm thấy đơn hàng này");
  const call = (path, method, token, data, extra = {}) =>
    request.fetch(root + "/api/" + path, {
      method,
      headers: { ...writeHeader, ...(token ? { Cookie: token } : {}), ...extra },
      data,
    });
  expect((await call("orders", "GET")).status()).toBe(401);
  expect((await call("orders/admin", "GET", reader)).status()).toBe(403);
  await adminPage.getByRole("button", { name: "Truyện và kho", exact: true }).click();
  await adminPage.getByRole("button", { name: /Thư viện lúc không giờ/ }).click();
  await expect(adminPage.getByRole("heading", { name: "Kho theo SKU" })).toBeVisible();
  await adminPage.getByLabel("Bộ truyện", { exact: true }).selectOption("");
  await adminPage.getByLabel("Tên bộ").fill("Kiểm thử " + Date.now());
  await adminPage.getByRole("textbox", { name: "Thể loại", exact: true }).fill("Kiểm thử");
  await adminPage.getByLabel("Tác giả").fill("Nhóm 10");
  await adminPage.getByLabel("Mô tả").fill("Bộ dữ liệu kiểm thử tạm thời.");
  const createdBook = adminPage.waitForResponse((r) => r.url().endsWith("/api/catalog") && r.request().method() === "POST");
  await adminPage.getByRole("button", { name: "Lưu bộ truyện" }).click();
  const book = await (await createdBook).json();
  try {
    await adminPage.getByLabel("Tập", { exact: true }).fill("1");
    await adminPage.getByLabel("Phiên bản", { exact: true }).fill("Demo");
    await adminPage.getByLabel("Giá bán", { exact: true }).fill("10000");
    await adminPage.getByLabel("Tồn đầu").fill("0");
    const createdVariant = adminPage.waitForResponse((r) => r.url().endsWith(`/api/catalog/${book.id}/variants`));
    await adminPage.getByRole("button", { name: "Thêm SKU" }).click();
    const detail = await (await createdVariant).json();
    const sku = detail.variants[0].id;
    await adminPage.getByLabel("Lượng điều chỉnh").fill("1");
    await adminPage.getByRole("button", { name: "Cập nhật kho" }).click();
    await expect(adminPage.getByText(/Có thể bán 1/)).toBeVisible();
    const payload = {
      items: [{ sku, qty: 1 }],
      recipient: "Test",
      phone: "0900000000",
      address: "Demo",
      payment: "SIM_FAIL",
    };
    const buy = (token, key, x) =>
      call("orders", "POST", token, x, { "Idempotency-Key": key });
    async function orderState(id, token, states) {
      await expect
        .poll(
          async () => {
            const r = await call("orders/" + id, "GET", token);
            return states.includes((await r.json()).status);
          },
          { timeout: 45000 },
        )
        .toBe(true);
    }
    const key = crypto.randomUUID();
    const first = await (await buy(reader, key, payload)).json();
    expect((await (await buy(reader, key, payload)).json()).id).toBe(first.id);
    expect(
      (await buy(reader, key, { ...payload, address: "Khác" })).status(),
    ).toBe(409);
    await orderState(first.id, reader, ["PAYMENT_FAILED"]);
    expect((await call("orders/" + first.id, "GET", other)).status()).toBe(404);
    const placed = await Promise.all(
      [reader, other].map(async (token) => ({
        token,
        id: (
          await (
            await buy(token, crypto.randomUUID(), {
              ...payload,
              payment: "COD",
            })
          ).json()
        ).id,
      })),
    );
    for (const p of placed)
      await orderState(p.id, p.token, ["CONFIRMED", "OUT_OF_STOCK"]);
    const results = await Promise.all(
      placed.map(
        async (p) =>
          (await (await call("orders/" + p.id, "GET", p.token)).json()).status,
      ),
    );
    expect([...results].sort()).toEqual(["CONFIRMED", "OUT_OF_STOCK"]);
    const stock = (await (await call("catalog/" + book.id, "GET")).json())
      .variants[0];
    expect(stock.available).toBe(0);
    expect(stock.held).toBe(0);
    const winner = placed[results.indexOf("CONFIRMED")];
    for (const status of ["SHIPPED", "DELIVERED"])
      expect(
        (
          await call("orders/admin/" + winner.id, "PATCH", admin, { status })
        ).ok(),
      ).toBeTruthy();
    const live = await (
      await call("assistant/ask", "POST", null, {
        question: "Giá tập 1 của " + book.title + "?",
      })
    ).json();
    expect(live.mode).toBe("live");
    expect(live.answer).toContain("10.000");
  } finally {
    await call("catalog/" + book.id, "DELETE", admin);
    await adminPage.close();
    await otherPage.close();
  }
});
test("Quản trị tài liệu AI, cập nhật và loại bỏ nguồn", async ({page,request}) => {
  const token=await login(page,"manager");
  const headers={...writeHeader,Cookie:token};
  const idTag="KT"+Date.now();
  const title="Chính sách "+idTag;
  const doc={title,source:idTag,body:"Mã ưu đãi của chương trình là BONGMAI."};
  await page.getByRole("button",{name:"Quản trị",exact:true}).click();
  await page.getByRole("button",{name:"Tài liệu AI",exact:true}).click();
  await page.getByLabel("Tiêu đề").fill(title);
  await page.getByLabel("Nguồn",{exact:true}).fill(idTag);
  await page.getByLabel("Nội dung",{exact:true}).fill(doc.body);
  const created=page.waitForResponse(r=>r.url().endsWith("/assistant/documents") && r.request().method()==="POST");
  await page.getByRole("button",{name:"Lưu và lập chỉ mục"}).click();
  const {id}=await (await created).json();
  const url=root+"/api/assistant/documents/"+id;
  let removed = false;
  try {
    const read=()=>request.post(root+"/api/assistant/ask",{headers:writeHeader,data:{question:title+" có mã gì?"},timeout:100000}).then(r=>r.json());
    expect((await read()).sources.join(" ")).toContain(idTag);
    await page.getByLabel("Chọn tài liệu").selectOption(id);
    await page.getByLabel("Nguồn", { exact: true }).fill(idTag + "-v2");
    await page.getByLabel("Nội dung", { exact: true }).fill("Mã ưu đãi hiện hành là TRUCXANH.");
    const changed = page.waitForResponse((r) => r.url() === url && r.request().method() === "PUT");
    await page.getByRole("button", { name: "Lưu và lập chỉ mục" }).click();
    expect((await changed).ok()).toBeTruthy();
    expect((await read()).sources.join(" ")).toContain(idTag+"-v2");
    await page.getByLabel("Chọn tài liệu").selectOption(id);
    page.once("dialog", (dialog) => dialog.accept());
    const deletion = page.waitForResponse((r) => r.url() === url && r.request().method() === "DELETE");
    await page.getByRole("button", { name: "Xóa tài liệu" }).click();
    removed = (await deletion).ok();
    expect(removed).toBeTruthy();
  } finally {
    if (!removed) await request.delete(url, { headers });
  }
  const all=await (await request.get(root+"/api/assistant/documents",{headers})).json();
  expect(all.some(d=>d.id===id)).toBe(false);
});

test("Hồ sơ tài khoản qua Gateway chỉ được đọc và sửa bởi chủ tài khoản", async ({
  browser,
  page,
  request,
}) => {
  const url = root + "/api/accounts/me";
  expect((await request.get(url)).status()).toBe(401);

  const token = await login(page, "reader");
  const headers = { ...writeHeader, Cookie: token };
  const original = await request.get(url, { headers });
  expect(original.ok()).toBeTruthy();
  const originalProfile = await original.json();
  const otherPage = await browser.newPage();
  try {
    const other = { Cookie: await login(otherPage, "reader2") };
    const originalOther = await request.get(url, { headers: other });
    expect(originalOther.ok()).toBeTruthy();
    const otherProfile = await originalOther.json();

    const name = "Bạn đọc " + Date.now();
    await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
    await page.getByLabel("Tên hiển thị").fill(name);
    await page.getByLabel("Điện thoại").fill("0900000000");
    await page.route("**/api/addresses/wards/00004/localities", (route) =>
      route.fulfill({ json: ["Tổ dân phố 1"] }),
    );
    const legacy = page.getByRole("button", { name: "Chọn lại tỉnh và xã/phường" });
    if (await legacy.isVisible()) await legacy.click();
    await fillStructuredAddress(page, "Địa chỉ kiểm thử");
    await expect(page.locator("datalist option")).toHaveAttribute("value", "Tổ dân phố 1");
    await page.getByLabel("Xã/phường/đặc khu", { exact: true }).selectOption("00008");
    await expect(page.getByLabel("Thôn, ấp hoặc tổ dân phố")).toHaveValue("");
    await page.getByLabel("Tỉnh/thành phố", { exact: true }).selectOption("79");
    await expect(page.getByLabel("Xã/phường/đặc khu", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Thôn, ấp hoặc tổ dân phố")).toHaveCount(0);
    await fillStructuredAddress(page, "Địa chỉ kiểm thử");
    await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
    await expect(page.getByRole("status")).toHaveText("Đã lưu hồ sơ.");
    expect(await (await request.get(url, { headers })).json()).toEqual({
      displayName: name,
      phone: "0900000000",
      address: "Địa chỉ kiểm thử, Tổ dân phố 1, Phường Ba Đình, Thành phố Hà Nội",
      addressDetails: { provinceCode: "01", wardCode: "00004", locality: "Tổ dân phố 1", detail: "Địa chỉ kiểm thử" },
    });
    expect(await (await request.get(url, { headers: other })).json()).toEqual(otherProfile);
    await page.getByRole("button", { name: "Khám phá", exact: true }).click();
    await page.getByRole("button", { name: "Bộ truyện nổi bật" }).click();
    await page.getByRole("button", { name: "Thêm vào giỏ" }).click();
    await page.getByRole("button", { name: "Xem giỏ hàng" }).click();
    await expect(page.getByLabel("Tỉnh/thành phố", { exact: true })).toHaveValue("01");
    await expect(page.getByLabel("Xã/phường/đặc khu", { exact: true })).toHaveValue("00004");
    await expect(page.getByLabel("Địa chỉ chi tiết")).toHaveValue("Địa chỉ kiểm thử");
  } finally {
    await request.put(url, { headers, data: originalProfile });
    await otherPage.close();
  }
});
