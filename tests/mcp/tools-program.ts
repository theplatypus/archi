// The tools as the build makes them, from the code as it is now, started like an assistant does.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { build } from "vite";

/** Builds the tools in a folder of their own, so that they can't lean on this project's packages. */
export async function buildTools(): Promise<{ readonly program: string; readonly remove: () => void }> {
  const folder = mkdtempSync(join(tmpdir(), "archi-tools-"));
  await build({
    configFile: resolve(import.meta.dirname, "../../vite.tools.config.ts"),
    logLevel: "error",
    build: { outDir: folder },
  });
  return { program: join(folder, "archi-mcp.mjs"), remove: () => rmSync(folder, { recursive: true }) };
}

export interface Assistant {
  readonly client: Client;
  readonly pid: number;
  /** Calls a tool and gives its text. */
  readonly ask: (tool: string, input?: Record<string, unknown>) => Promise<{ text: string; failed: boolean }>;
}

/** Speaks the newest protocol the tools know, or the one from before 2026 that many assistants still use. */
export async function startAssistant(program: string, name = "Claude", protocol: "newest" | "older" = "newest"): Promise<Assistant> {
  const client = new Client(
    { name, version: "1.0.0" },
    { versionNegotiation: { mode: protocol === "newest" ? "auto" : "legacy" } },
  );
  const transport = new StdioClientTransport({ command: process.execPath, args: [program], stderr: "pipe" });
  await client.connect(transport);
  if (transport.pid === null) throw new Error("The tools didn't start");
  return {
    client,
    pid: transport.pid,
    ask: async (tool, input = {}) => {
      const result = await client.callTool({ name: tool, arguments: input });
      const text = result.content.map((part) => (part.type === "text" ? part.text : "")).join("\n");
      return { text, failed: result.isError === true };
    },
  };
}
