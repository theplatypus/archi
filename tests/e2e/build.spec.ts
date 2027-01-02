import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

const folder = resolve(import.meta.dirname, "../../dist");

test("Archi is one file that opens from disk, offline", async ({ page, context }) => {
  expect(readdirSync(folder).toSorted()).toEqual(["archi-chat.mjs", "archi-mcp.mjs", "archi.html", "archi.mcpb", "online"]);
  expect(readdirSync(resolve(folder, "online")).toSorted()).toEqual(["page", "relay.mjs"]);
  expect(readdirSync(resolve(folder, "online/page")).toSorted()).toEqual(["_headers", "index.html", "privacy.html"]);

  const address = pathToFileURL(resolve(folder, "archi.html")).href;
  const others: string[] = [];
  const errors: string[] = [];
  page.on("request", (request) => {
    if (request.url() !== address && !request.url().startsWith("data:")) others.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await context.setOffline(true);
  await page.goto(address);
  await expect(page.getByTitle("Total area")).toHaveText("80.0 m²");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".solid-marks")).toContainText("80.0 m²");
  expect(others).toEqual([]);
  expect(errors).toEqual([]);
});

// Visitors wait for the page for the web. The other one is opened from disk, and has the chat too.
test("each page stays small when it is compressed", () => {
  for (const [name, most] of [["online/page/index.html", 400_000], ["archi.html", 420_000]] as const) {
    expect(gzipSync(readFileSync(resolve(folder, name))).length, name).toBeLessThan(most);
  }
});

test("the file for Claude Desktop holds the tools and lists them", () => {
  const files = unzipSync(readFileSync(resolve(folder, "archi.mcpb")));
  expect(Object.keys(files).filter((name) => !name.endsWith("/")).toSorted()).toEqual(["icon.png", "manifest.json", "server/archi-mcp.mjs"]);
  const { tools } = JSON.parse(strFromU8(files["manifest.json"] ?? new Uint8Array())) as { tools: { name: string }[] };
  expect(tools.map(({ name }) => name)).toEqual(expect.arrayContaining(["connect", "describe-plan", "add-wall", "change-plan", "try-change", "undo-change"]));
});

test("the page holds nothing of the tools for assistants", () => {
  const [page, tools] = ["archi.html", "archi-mcp.mjs"].map((name) => readFileSync(resolve(folder, name), "utf8"));
  // Words of the MCP library, which are in the tools.
  for (const word of ["notifications/initialized", "sec-websocket-accept"]) {
    expect(tools?.toLowerCase()).toContain(word);
    expect(page?.toLowerCase()).not.toContain(word);
  }
});

test("each file holds the licence of Archi and those of the packages inside it, once", () => {
  const inside = {
    "archi.html": ["react-dom", "@radix-ui/react-dialog", "zod", "three"],
    "online/page/index.html": ["react-dom", "zod", "three"],
    // The last ones come inside other packages.
    "archi-mcp.mjs": ["@modelcontextprotocol/server", "ws", "ajv", "fast-uri"],
    "archi-chat.mjs": ["@agentclientprotocol/codex-acp", "vscode-jsonrpc", "open", "diff"],
  };
  for (const [name, packages] of Object.entries(inside)) {
    const [notices = ""] = readFileSync(resolve(folder, name), "utf8").split("How to Apply These Terms to Your New Programs");
    expect(notices.length, name).toBeLessThan(120_000);
    expect(notices.match(/^Copyright \(C\) 2026 Nicolas Bloyet/gm), name).toHaveLength(1);
    expect(notices, name).toContain("It isn't made, endorsed or sponsored by OpenAI");
    expect(notices.match(/GNU AFFERO GENERAL PUBLIC LICENSE\n/g), name).toHaveLength(1);
    const lines = notices.split("\n").flatMap((line) => line.split(", "));
    for (const one of packages) expect(lines.filter((line) => line.replace(/ \d.*/, "") === one), `${one} in ${name}`).toHaveLength(1);
  }
});
