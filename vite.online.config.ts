import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { addNotices } from "./scripts/notices.ts";
import { addPrivacy } from "./scripts/privacy.ts";
import { addHeaders, sourceOf } from "./scripts/online.ts";

const { repository } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8")) as { repository?: string };
// Without a public source, the page has no link to it. It may not go online then: see FR-032 of the online version.
const source = repository && sourceOf(repository, execFileSync("git", ["rev-parse", "HEAD"], { cwd: import.meta.dirname, encoding: "utf8" }).trim());

// The page for the web. `src/online.ts` reads the mode.
export default defineConfig({
  mode: "online",
  appType: "mpa",
  define: { "import.meta.env.VITE_SOURCE": source ? JSON.stringify(source) : "undefined" },
  plugins: [react(), viteSingleFile(), addNotices(), addHeaders(), addPrivacy(source || undefined)],
  build: {
    outDir: "dist/online/page",
    emptyOutDir: true,
    // Archi's own modules do nothing by being loaded. So the chat, which nothing uses here, is left out with all it prepares.
    rolldownOptions: { treeshake: { moduleSideEffects: [{ test: /\/src\/(ui|editor|bridge)\/.*\.tsx?$/, sideEffects: false }] } },
  },
});
