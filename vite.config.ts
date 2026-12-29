import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";
import { addNotices } from "./scripts/notices.ts";

/** Names the built page after the application, since people open it from their own folders. */
function nameThePage(fileName: string): Plugin {
  return {
    name: "archi:name-the-page",
    enforce: "post",
    generateBundle(_options, bundle) {
      const page = bundle["index.html"];
      if (page) page.fileName = fileName;
    },
  };
}

export default defineConfig({
  plugins: [react(), viteSingleFile(), addNotices(), nameThePage("archi.html")],
  test: {
    include: ["tests/{core,bridge,editor,mcp,chat,relay}/**/*.test.ts"],
  },
});
