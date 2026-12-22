import { expect, test } from "@playwright/test";

const account = role => ({ id: role + "-id", role, email: role + "@example.test", displayName: "Bạn đọc" });
const guest = JSON.stringify([{ sku: 7, qty: 2 }]);

async function session(page, initial, login = initial) {
  const state = { role: initial, logouts: 0, fail: false, calls: [] };
  await page.addInitScript(value => {
    if (!localStorage.getItem("conan-cart:guest")) localStorage.setItem("conan-cart:guest", value);
  }, guest);
  await page.route("**/api/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(5);
    state.calls.push(path);
    if (path === "auth/login") {
      state.role = login;
      return route.fulfill({ json: account(login) });
    }
    if (path === "auth/logout") {
      expect(request.method()).toBe("POST");
      state.logouts++;
      if (state.fail) return route.fulfill({ status: 503, json: { detail: "Chưa thể đăng xuất." } });
      state.role = null;
      return route.fulfill({ status: 204 });
    }
    if (path === "auth/me") return route.fulfill(state.role ? { json: account(state.role) } : { status: 401 });
    return route.fulfill({ json: path === "assistant/settings" ? { enabled: true } : [] });
  });
  return state;
}

async function noSwitch(page) {
  await expect(page.locator('a[href^="/"], a[target="_blank"]')).toHaveCount(0);
  await expect(page.locator("button, a").filter({ hasText: /Về (trang )?(cửa hàng|người dùng)|Xem trên cửa hàng/ })).toHaveCount(0);
}

async function login(form) {
  await form.locator('input[name="email"]').fill("demo@example.test");
  await form.locator('input[name="password"]').fill("example123");
  await form.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

for (const [root, role] of [["/quan-tri", "admin"], ["/nha-sach", "staff"]]) {
  test(role + " keeps login, drawer, logout and failures local", async ({ page }) => {
    const state = await session(page, null, role);
    await page.goto(root + "/khong-ton-tai");
    await expect(page.locator(".portal-login-form")).toBeVisible();
    await noSwitch(page);
    await login(page.locator("main"));
    await expect(page.locator(".portal-nav-group-label")).toHaveCount(role === "admin" ? 6 : 4);
    await expect(page.locator('.portal-nav [aria-current="page"]')).toHaveCount(1);
    await noSwitch(page);
    await page.setViewportSize({ width: 375, height: 740 });
    const menu = page.getByRole("button", { name: "Mở trình đơn" });
    await menu.click();
    await expect(page.getByRole("dialog").getByText("Bạn đọc")).toBeVisible();
    await expect(page.getByRole("button", { name: "Đóng trình đơn" })).toBeVisible();
    await noSwitch(page);
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    state.fail = true;
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page.getByRole("alert")).toContainText("Chưa thể đăng xuất.");
    await expect(page.locator(".portal-shell")).toBeVisible();
    state.fail = false;
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page.locator(".portal-login-form input[type=email]")).toBeFocused();
    await expect(page).toHaveURL(root);
    await noSwitch(page);
    expect(await page.evaluate(() => localStorage.getItem("conan-cart:guest"))).toBe(guest);
  });

  test(role + " is revoked after shop login and never owns the guest basket", async ({ page }) => {
    const state = await session(page, null, role);
    await page.goto("/");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await login(dialog);
    await expect(dialog.getByRole("alert")).toHaveText("Tài khoản này không dùng để mua hàng. Vui lòng đăng nhập bằng tài khoản khách hàng.");
    await expect(page).toHaveURL("/");
    expect(state.logouts).toBe(1);
    await expect(page.locator('a[href^="/quan-tri"],a[href^="/nha-sach"]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("conan-cart:guest"))).toBe(guest);
    expect(await page.evaluate(id => localStorage.getItem("conan-cart:" + id), account(role).id)).toBeNull();
  });

  test(role + " restored on private shop paths is blocked without revocation", async ({ page }) => {
    const state = await session(page, role);
    for (const path of ["/", "/tai-khoan", "/don-hang", "/don-hang/abc"]) {
      await page.goto(path);
      await expect(page.locator(".session-warning button")).toHaveText("Đăng xuất");
      await expect(page).toHaveURL(path);
      await expect(page.locator(".portal-shell")).toHaveCount(0);
    }
    expect(state.logouts).toBe(0);
    expect(state.calls.filter(path => !["auth/me", "catalog"].includes(path))).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem("conan-cart:guest"))).toBe(guest);
  });

  test(root + " refuses an existing customer and a new customer login", async ({ page }) => {
    const state = await session(page, "customer");
    await page.goto(root);
    await expect(page.getByRole("alert")).toContainText("không có quyền");
    await noSwitch(page);
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await login(page.locator("main"));
    await expect(page.getByRole("alert")).toContainText("không có quyền");
    await expect(page.locator(".portal-login-form")).toBeVisible();
    await expect(page).toHaveURL(root);
    expect(state.logouts).toBe(2);
    expect(state.calls.some(path => path.startsWith("admin/") || path === "orders/admin")).toBe(false);
  });
}

test("only exact segments reserve an internal namespace", async ({ page }) => {
  await session(page, null);
  for (const path of ["/quan-tri-vien", "/nha-sach-khac"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
    await expect(page.locator(".portal-login-screen")).toHaveCount(0);
  }
});

test("expired Admin session clears the workspace and query locally", async ({ page }) => {
  await session(page, "admin");
  await page.route("**/api/admin/users", route => route.fulfill({ status: 401 }));
  await page.goto("/quan-tri?tab=accounts");
  await expect(page.locator(".portal-login-form")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Phiên đăng nhập đã hết hạn");
  await expect(page).toHaveURL("/quan-tri");
});

test("Staff cannot enter Admin, while Admin can enter Staff directly", async ({ page }) => {
  const state = await session(page, "staff");
  await page.goto("/quan-tri?tab=accounts");
  await expect(page.getByRole("alert")).toContainText("không có quyền");
  expect(state.calls).not.toContain("admin/users");
  state.role = "admin";
  await page.goto("/nha-sach");
  await expect(page.locator(".portal-shell--bookstore")).toBeVisible();
  await noSwitch(page);
});

test("failed revocation leaves an incompatible shop session blocked until logout succeeds", async ({ page }) => {
  const state = await session(page, null, "staff");
  state.fail = true;
  await page.goto("/");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await login(dialog);
  await expect(dialog.getByRole("alert")).toContainText("Chưa thể đăng xuất.");
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(page.locator(".session-warning")).toBeVisible();
  state.fail = false;
  await page.locator(".session-warning button").click();
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeEnabled();
  expect(state.logouts).toBe(2);
  await expect(page).toHaveURL("/");
});
