// Packs the built tools into the file that adds them to Claude Desktop with a double click.
// The format: https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { strToU8, zipSync } from "fflate";

const root = resolve(import.meta.dirname, "..");
const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { version: string };

const description = {
  manifest_version: "0.3",
  name: "archi",
  display_name: "Archi",
  version,
  description: "Lets Claude read and change the home that is open in Archi, on this computer.",
  author: { name: "Archi" },
  server: {
    type: "node",
    entry_point: "server/archi-mcp.mjs",
    mcp_config: { command: "node", args: ["${__dirname}/server/archi-mcp.mjs"] },
  },
  tools: [{ name: "connect", description: "Says whether Archi's tools are ready." }],
  compatibility: { platforms: ["darwin", "win32", "linux"], runtimes: { node: ">=20.0.0" } },
};

const files = {
  "manifest.json": strToU8(JSON.stringify(description, null, 2)),
  server: { "archi-mcp.mjs": new Uint8Array(readFileSync(resolve(root, "dist/archi-mcp.mjs"))) },
};
writeFileSync(resolve(root, "dist/archi.mcpb"), zipSync(files));
