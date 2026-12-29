import { defineConfig } from "@playwright/test";

const address = "http://localhost:4179/archi.html";
/** The page for the web, with its headers. */
const online = "http://localhost:4181/";
const others = ["speed*.spec.ts", "{assistant,chat}*.spec.ts"];

// Tests run on the built page. They use a local address because the browser's private storage, which stands in
// for the save window, doesn't exist for a page on disk. build.spec.ts covers the page on disk.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env["CI"],
  reporter: "list",
  use: { baseURL: address, viewport: { width: 1280, height: 800 } },
  webServer: [
    { command: "npx vite preview --port 4179 --strictPort", url: address },
    { command: "npx vite preview --config vite.online.config.ts --port 4181 --strictPort", url: online },
    // Serves the page of speed.spec.ts, which isn't part of the build. Also starts while `npm run dev` is running.
    { command: "npx vite --port 4180 --strictPort --bypass-lock", url: "http://localhost:4180/tests/e2e/speed.html" },
  ],
  projects: [
    { name: "chrome", testIgnore: others, use: { channel: "chrome" } },
    { name: "edge", testIgnore: others, use: { channel: "msedge" } },
    // The editor is the same in the page for the web.
    { name: "online", testIgnore: [...others, "build.spec.ts", "online*.spec.ts"], use: { channel: "chrome", baseURL: online } },
    // One browser after the other, because pages find the tools of all of them.
    { name: "assistant-chrome", testMatch: "{assistant,chat}*.spec.ts", workers: 1, use: { channel: "chrome" } },
    { name: "assistant-edge", testMatch: "{assistant,chat}*.spec.ts", dependencies: ["assistant-chrome"], workers: 1, use: { channel: "msedge" } },
    // Alone and one at a time, so that other tests don't slow it down.
    { name: "speed", testMatch: "speed*.spec.ts", dependencies: ["chrome", "edge", "online", "assistant-edge"], workers: 1, use: { channel: "chrome" } },
    // Browsers without file access download a copy instead. Needs `npx playwright install webkit`.
    { name: "webkit", testMatch: ["files.spec.ts", "fields.spec.ts", "online*.spec.ts"], use: { browserName: "webkit" } },
  ],
});
