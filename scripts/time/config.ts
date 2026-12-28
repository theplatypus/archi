import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "requests.ts",
  outputDir: "../../node_modules/.cache/archi-time",
  reporter: "line",
  workers: 1,
  timeout: 30 * 60_000,
  use: { channel: "chrome", viewport: { width: 1280, height: 800 } },
});
