// What is in each of the two pages, built here from the same source.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { privacyPage } from "../../scripts/privacy";
import { headersOf, sourceOf } from "../../scripts/online";

const root = resolve(import.meta.dirname, "../..");

/** The built files by name, as text. Nothing is written. */
async function built(config: string): Promise<Record<string, string>> {
  vi.stubEnv("NODE_ENV", "production");
  const result = await build({ root, configFile: resolve(root, config), logLevel: "silent", build: { write: false } });
  vi.unstubAllEnvs();
  if (!("output" in result)) throw new Error("One result was expected.");
  return Object.fromEntries(result.output.map((file) => [file.fileName, file.type === "asset" ? String(file.source) : file.code]));
}

/** Without the licences, which name OpenAI and others. */
const withoutNotices = (page: string) => page.replace(/<!--[\s\S]*?-->/, "").replace(/\/\*![\s\S]*?\*\//, "");

/** Words of the chat, of Codex, and of the ways to programs on the user's computer. */
const ONLY_DOWNLOADED = ["Codex", "Archi Chat", "ChatGPT plan", "archi.mcpb", "127.0.0.1", "ws://", "localhost", "loopback-network", "47100", "47120", ".chat{"];
const ONLY_ONLINE = ["About Archi", "Archi needs a computer", "This window is narrow", "Show the code", "/privacy", "/page/", "It calls itself"];

describe("the two pages", () => {
  let online: Record<string, string>;
  let downloaded: Record<string, string>;
  beforeAll(async () => {
    online = await built("vite.online.config.ts");
    downloaded = await built("vite.config.ts");
  }, 60_000);

  test("the one for the web comes with its headers, and the downloaded one alone", () => {
    expect(Object.keys(online).toSorted()).toEqual(["_headers", "index.html", "privacy.html"]);
    expect(Object.keys(downloaded)).toEqual(["archi.html"]);
  });

  test("the one for the web holds nothing of the chat, of Codex or of programs on the user's computer", () => {
    const page = withoutNotices(online["index.html"] ?? "");
    expect(page).toContain("Total area");
    expect(ONLY_DOWNLOADED.filter((word) => page.includes(word))).toEqual([]);
    for (const word of ONLY_ONLINE) expect(page).toContain(word);
  });

  test("the downloaded one keeps its chat and its tools, and gets nothing of the other", () => {
    const page = withoutNotices(downloaded["archi.html"] ?? "");
    for (const word of ["Codex", "archi.mcpb", "127.0.0.1", "loopback-network", ".chat{"]) expect(page).toContain(word);
    expect(ONLY_ONLINE.filter((word) => page.includes(word))).toEqual([]);
  });

  test("the headers allow the script of the page and nothing from elsewhere", () => {
    const headers = online["_headers"] ?? "";
    const [, script = ""] = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(online["index.html"] ?? "") ?? [];
    expect(script.length).toBeGreaterThan(100_000);
    expect(headers).toContain(`script-src 'sha256-${createHash("sha256").update(script).digest("base64")}';`);
    for (const part of ["/*\n", "default-src 'none'", "connect-src 'self'", "frame-ancestors 'none'", "Referrer-Policy: no-referrer", "Cache-Control: no-cache"]) expect(headers).toContain(part);
    expect(headers).not.toMatch(/https?:|Set-Cookie|unsafe-eval/);
  });
});

test("a page with another script than its own isn't built", () => {
  expect(() => headersOf("<p></p>")).toThrow("exactly one script");
  expect(() => headersOf("<script>1</script><script>2</script>")).toThrow("exactly one script");
});

test("the source is that of one commit, and there is no link before it is public", () => {
  expect(sourceOf(undefined, "abc")).toBeUndefined();
  for (const address of ["https://code.example/archi", "https://code.example/archi.git", "https://code.example/archi/"]) expect(sourceOf(address, "abc")).toBe("https://code.example/archi/tree/abc");
});

describe("the privacy notice", () => {
  test("says who runs Archi online, and how to do without a server", () => {
    const page = privacyPage("https://code.example/archi/tree/abc");
    expect(page).toMatch(/<h2 id="who-runs-it">[\s\S]*href="mailto:[^"]+@[^"]+"/);
    expect(page).toMatch(/<h2 id="without-a-server">[\s\S]*href="https:\/\/code\.example\/archi\/tree\/abc#build-and-open-it"/);
    // Nothing of the notice for the downloaded Archi.
    expect(page).not.toContain("Codex");
    expect(privacyPage()).not.toContain("#build-and-open-it");
  });

  test("can't be left out, nor whom to write to", () => {
    expect(() => privacyPage(undefined, "# Privacy")).toThrow("no part about Archi online");
    expect(() => privacyPage(undefined, "## Archi online\n\nNothing\n\n## Questions\n")).toThrow("nobody to write to");
  });
});

test("the settings for hosting Archi without Cloudflare are the same, but for what only Cloudflare has", () => {
  const read = (file: string) => JSON.parse(readFileSync(resolve(root, file), "utf8").replace(/^\s*\/\/.*$/gm, "")) as Record<string, unknown> & { vars: Record<string, string> };
  const [theirs, own] = [read("wrangler.jsonc"), read("workerd.jsonc")];
  const { $schema, workers_dev, preview_urls, send_metrics, observability, vars, ...same } = theirs;
  expect([$schema, workers_dev, preview_urls, send_metrics, observability]).not.toContain(undefined);
  const { KEPT_IN, ...ownVars } = vars;
  expect(KEPT_IN).toBe("eu");
  expect(own).toEqual({ ...same, vars: ownVars });
});
