import { defineConfig } from "vite";
import { addNotices } from "./scripts/notices.ts";

// The relay between the page for the web and assistants, for Cloudflare's program. It goes online with the page.
export default defineConfig({
  plugins: [addNotices()],
  publicDir: false,
  ssr: { noExternal: true, target: "webworker" },
  build: {
    ssr: "src/relay/worker.ts",
    outDir: "dist/online",
    emptyOutDir: false,
    target: "es2024",
    rolldownOptions: { external: ["cloudflare:workers"], output: { entryFileNames: "relay.mjs", codeSplitting: false } },
  },
});
