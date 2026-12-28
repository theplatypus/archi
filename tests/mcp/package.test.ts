// The file that adds Archi's tools to Claude Desktop. Its description follows
// https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md, read on 2026-12-24.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeAll, expect, test } from "vitest";
import { z } from "zod";
import { version } from "../../src/bridge/messages";
import { listCommands } from "../../src/core";
import { buildTools, startAssistant } from "./tools-program";

const text = z.string().min(1);
/** What the format knows, and what Archi uses of it. Anything else is a mistake. */
const Manifest = z.strictObject({
  manifest_version: z.literal("0.3"),
  name: z.string().regex(/^[a-z0-9-]+$/),
  display_name: text,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  description: text.max(120),
  long_description: text,
  author: z.strictObject({ name: text }),
  license: z.literal("AGPL-3.0-only"),
  icon: z.string().endsWith(".png"),
  server: z.strictObject({
    type: z.literal("node"),
    entry_point: text,
    mcp_config: z.strictObject({ command: z.literal("node"), args: z.array(text) }),
  }),
  tools: z.array(z.strictObject({ name: text, description: text })),
  keywords: z.array(text),
  compatibility: z.strictObject({ platforms: z.array(z.enum(["darwin", "win32", "linux"])), runtimes: z.strictObject({ node: text }) }),
});

let built: Awaited<ReturnType<typeof buildTools>>;
let files: Record<string, Uint8Array>;
let manifest: z.infer<typeof Manifest>;
/** With a space and an accent, as many folders have. */
let elsewhere: string;

beforeAll(async () => {
  built = await buildTools();
  const folder = dirname(built.program);
  execFileSync(process.execPath, [resolve(import.meta.dirname, "../../scripts/pack-tools.ts"), folder]);
  files = unzipSync(readFileSync(join(folder, "archi.mcpb")));
  manifest = Manifest.parse(JSON.parse(strFromU8(files["manifest.json"] ?? new Uint8Array())));
  elsewhere = mkdtempSync(join(tmpdir(), "Téléchargements d’Archi "));
}, 30_000);
afterAll(() => {
  built.remove();
  rmSync(elsewhere, { recursive: true });
});

test("holds the same program, the version of Archi, and an icon", () => {
  expect(manifest.version).toBe(version);
  expect(Buffer.from(files[manifest.server.entry_point] ?? []).equals(readFileSync(built.program))).toBe(true);
  const icon = Buffer.from(files[manifest.icon] ?? []);
  expect(icon.subarray(1, 4).toString()).toBe("PNG");
  expect([icon.readUInt32BE(16), icon.readUInt32BE(20)]).toEqual([512, 512]);
  expect(Object.keys(files).filter((name) => !name.endsWith("/")).toSorted()).toEqual([manifest.icon, "manifest.json", manifest.server.entry_point].toSorted());
});

test("names every tool", () => {
  const names = ["connect", "change-plan", "try-change", "undo-change", ...listCommands().map(({ name }) => name)];
  expect(manifest.tools.map(({ name }) => name).toSorted()).toEqual(names.toSorted());
});

test("says before it is added that the plan may go to an AI service", () => {
  expect(manifest.long_description).toMatch(/reads? the whole plan.*AI service/s);
});

test("works from any folder, started the way its description says", async () => {
  for (const [name, content] of Object.entries(files)) {
    if (name.endsWith("/")) continue;
    mkdirSync(dirname(join(elsewhere, name)), { recursive: true });
    writeFileSync(join(elsewhere, name), content);
  }
  const [program = ""] = manifest.server.mcp_config.args.map((part) => part.replaceAll("${__dirname}", elsewhere));
  const assistant = await startAssistant(program);
  try {
    expect((await assistant.client.listTools()).tools.map(({ name }) => name).toSorted()).toEqual(manifest.tools.map(({ name }) => name).toSorted());
    expect((await assistant.ask("describe-plan")).text).toContain("No Archi plan is connected");
  } finally {
    await assistant.client.close();
  }
});
