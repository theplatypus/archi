// Packs the built tools into the file that adds them to Claude Desktop with a double click, in dist or in another folder:
// node scripts/pack-tools.ts [folder]
// The format: https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { strToU8, zipSync } from "fflate";

const root = resolve(import.meta.dirname, "..");
const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { version: string };

const folder = resolve(root, process.argv[2] ?? "dist");
const program = resolve(folder, "archi-mcp.mjs");

/** What the tools say about themselves, in short. */
async function listTools(): Promise<{ name: string; description: string }[]> {
  const client = new Client({ name: "pack-tools", version });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [program] }));
  const { tools } = await client.listTools();
  await client.close();
  return tools.map(({ name, title }) => ({ name, description: title ?? name }));
}

const description = {
  manifest_version: "0.3",
  name: "archi",
  display_name: "Archi",
  version,
  description: "Lets Claude read and change the home that is open in Archi, on this computer.",
  long_description:
    "Archi is a floor planner that runs in your browser. With these tools, Claude can look at the home that is open in Archi, and change it if you allow it.\n\n" +
    "To connect, open Archi, click **Assistant** at the top, and give Claude the sentence that is shown. Then approve it in Archi.\n\n" +
    "Once connected, Claude reads the whole plan, and may send it to the AI service it uses. You can undo everything it does.",
  author: { name: "Archi" },
  license: "AGPL-3.0-only",
  icon: "icon.png",
  server: {
    type: "node",
    entry_point: "server/archi-mcp.mjs",
    mcp_config: { command: "node", args: ["${__dirname}/server/archi-mcp.mjs"] },
  },
  tools: await listTools(),
  keywords: ["floor plan", "home", "rooms", "walls"],
  compatibility: { platforms: ["darwin", "win32", "linux"], runtimes: { node: ">=20.0.0" } },
};

const files = {
  "manifest.json": strToU8(JSON.stringify(description, null, 2)),
  "icon.png": new Uint8Array(readFileSync(resolve(root, "design/icon.png"))),
  server: { "archi-mcp.mjs": new Uint8Array(readFileSync(program)) },
};
writeFileSync(resolve(folder, "archi.mcpb"), zipSync(files));
