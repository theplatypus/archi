import { defineConfig } from "vite";
import { addNotices } from "./scripts/notices.ts";

// The tools for assistants: one program that needs nothing but Node. Claude Desktop brings its own Node, which can be
// older than the one used here.
export default defineConfig({
  plugins: [addNotices()],
  ssr: { noExternal: true },
  build: {
    ssr: "src/mcp/main.ts",
    target: "node20",
    emptyOutDir: false,
    rolldownOptions: {
      // Faster replacements that `ws` uses when they are there. It works without them.
      external: ["bufferutil", "utf-8-validate"],
      output: { entryFileNames: "archi-mcp.mjs", codeSplitting: false },
    },
  },
});
