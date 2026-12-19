import { expect } from "@playwright/test";

export const root = process.env.PLAYWRIGHT_BACKEND_URL
  ? "http://127.0.0.1:5176"
  : process.env.PLAYWRIGHT_BASE_URL || "http://localhost:8180";
export const password = process.env.PLAYWRIGHT_TEST_PASSWORD || "ConanDemo123!";
export const writeHeader = { "X-Conan-Request": "1" };

const email = (name) => name + "@example.test";

export async function ensureReaders(playwright, ...names) {
  const context = await playwright.request.newContext({ baseURL: root, extraHTTPHeaders: writeHeader });
  try {
    for (const name of names) {
      const response = await context.post("/api/auth/register", {
        data: { displayName: name, email: email(name), password },
      });
      expect([201, 409]).toContain(response.status());
    }
  } finally {
    await context.dispose();
  }
}

export async function submitLogin(page, name) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(email(name));
  await dialog.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await dialog.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
}

export async function login(page, name) {
  await page.goto(root);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await submitLogin(page, name);
  const cookies = await page.context().cookies(root + "/api/auth/me");
  const session = cookies.find((cookie) => cookie.name === "conan_session");
  expect(session?.httpOnly).toBe(true);
  return session.name + "=" + session.value;
}
