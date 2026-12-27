import { defineConfig } from "@playwright/test";

const address = "http://localhost:4179";

// Tests run on the built page. They use a local address because the browser's private storage, which stands in
// for the save window, doesn't exist for a page on disk. build.spec.ts covers the page on disk.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env["CI"],
  reporter: "list",
  use: { baseURL: address, viewport: { width: 1280, height: 800 } },
  webServer: [
    { command: "npx vite preview --port 4179 --strictPort", url: `${address}/archi.html` },
    // Serves the page of speed.spec.ts, which isn't part of the build. Also starts while `npm run dev` is running.
    { command: "npx vite --port 4180 --strictPort --bypass-lock", url: "http://localhost:4180/tests/e2e/speed.html" },
  ],
  projects: [
    { name: "chrome", testIgnore: ["speed.spec.ts", "{assistant,chat}*.spec.ts"], use: { channel: "chrome" } },
    { name: "edge", testIgnore: ["speed.spec.ts", "{assistant,chat}*.spec.ts"], use: { channel: "msedge" } },
    // One browser after the other, because pages find the tools of all of them.
    { name: "assistant-chrome", testMatch: "{assistant,chat}*.spec.ts", workers: 1, use: { channel: "chrome" } },
    { name: "assistant-edge", testMatch: "{assistant,chat}*.spec.ts", dependencies: ["assistant-chrome"], workers: 1, use: { channel: "msedge" } },
    // Alone and one at a time, so that other tests don't slow it down.
    { name: "speed", testMatch: "speed.spec.ts", dependencies: ["chrome", "edge", "assistant-edge"], workers: 1, use: { channel: "chrome" } },
    // Browsers without file access download a copy instead. Needs `npx playwright install webkit`.
    { name: "webkit", testMatch: "files.spec.ts", use: { browserName: "webkit" } },
  ],
});
