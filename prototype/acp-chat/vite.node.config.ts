import { resolve } from "node:path";
import { defineConfig } from "vite";

const here = import.meta.dirname;

export default defineConfig({
  root: here,
  ssr: { noExternal: true },
  build: {
    ssr: true,
    outDir: "out",
    emptyOutDir: false,
    target: "node24",
    rolldownOptions: {
      input: { tools: resolve(here, "tools.ts"), helper: resolve(here, "helper.ts") },
      external: ["bufferutil", "utf-8-validate"],
      output: { entryFileNames: "[name].mjs", chunkFileNames: "[name]-[hash].mjs" },
    },
  },
});
