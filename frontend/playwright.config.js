import { defineConfig } from "@playwright/test";
const testBackend = process.env.PLAYWRIGHT_BACKEND_URL;
const baseURL = testBackend
  ? "http://127.0.0.1:5176"
  : process.env.PLAYWRIGHT_BASE_URL || "http://localhost:8180";

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 180000,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
    headless: true,
  },
  reporter: "list",
  webServer: testBackend ? {
    command: "npm run dev -- --host 127.0.0.1 --port 5176",
    url: "http://127.0.0.1:5176",
    env: { BACKEND_URL: testBackend },
  } : undefined,
});
