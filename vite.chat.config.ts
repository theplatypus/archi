import { defineConfig } from "vite";

// Archi Chat: one program that needs nothing but Node and the agent.
export default defineConfig({
  ssr: { noExternal: true },
  build: {
    ssr: "src/chat/main.ts",
    target: "node24",
    emptyOutDir: false,
    rolldownOptions: {
      // Faster replacements that `ws` uses when they are there. It works without them.
      external: ["bufferutil", "utf-8-validate"],
      output: { entryFileNames: "archi-chat.mjs", codeSplitting: false },
    },
  },
});
