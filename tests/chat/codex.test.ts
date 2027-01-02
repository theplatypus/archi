// Codex is found, limited and started. See contracts/agent.md.
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { PLACES, codex } from "../../src/chat/agents/codex";
import { type Program, buildHelper } from "./helper-program";
import { talk } from "./talking";

let program: Program;
const closing: (() => void)[] = [];
beforeAll(async () => {
  program = await buildHelper();
}, 30_000);
afterAll(() => program.remove());
afterEach(() => closing.splice(0).forEach((close) => close()));

function newFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "archi-limits-"));
  closing.push(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

describe("Codex", () => {
  /** A program that says which version and features it has. It obeys its settings, except for `stubborn`. */
  function pretendCodex({ version = "0.175.0", features = "", listFails = false } = {}) {
    const path = join(newFolder(), "codex");
    writeFileSync(
      path,
      `#!${process.execPath}
const { existsSync, readFileSync } = require("node:fs");
if (process.argv[2] === "--version") console.log("codex-cli ${version}");
else if (process.argv[2] === "debug") console.log(${JSON.stringify(JSON.stringify(MODELS))});
else if (${listFails}) process.exit(2);
else {
  const file = process.env.CODEX_HOME + "/config.toml";
  if (!existsSync(file)) throw new Error("Started without settings");
  const settings = readFileSync(file, "utf8");
  for (const line of ${JSON.stringify(features)}.split("\\n")) {
    const [name] = line.split(" ");
    console.log(name !== "stubborn" && settings.includes('"' + name + '" = false') ? line.replace(/true$/, "false") : line);
  }
}
`,
    );
    chmodSync(path, 0o755);
    return path;
  }
  const signIn = { open: () => Promise.resolve(true), pass: () => Promise.resolve({ key: "the pass", goodUntil: Infinity }), forget() {}, signOut: () => Promise.resolve(true) };
  const FEATURES = "shell_tool    stable    true\nbrand_new_thing    under development    true\nmulti_agent    deprecated    true\nsteer    removed    true\nmemories    experimental    false";
  const MODELS = { models: [{ slug: "newest", priority: 1, apply_patch_tool_type: "freeform", multi_agent_version: "v2", shell_type: "unified_exec", experimental_supported_tools: ["clock"] }] };
  const prepare = (places: string[], folder = newFolder()) => codex({ signIn, adapter: ["node", "archi-chat.mjs", "adapt"], places }).prepare(folder);

  test("every feature is switched off, also one that Archi doesn't know", async () => {
    const folder = newFolder();
    const path = pretendCodex({ features: FEATURES });
    const { command, args, env, isGood } = await prepare([path], folder);
    expect([command, args, isGood()]).toEqual(["node", ["archi-chat.mjs", "adapt"], true]);
    const file = join(folder, "home", "config.toml");
    const settings = readFileSync(file, "utf8");
    for (const name of ["shell_tool", "brand_new_thing", "multi_agent", "plugins", "apps"]) expect(settings).toContain(`"${name}" = false`);
    expect(settings).toContain('web_search = "disabled"');
    expect(settings).not.toContain("the pass");
    expect(statSync(file).mode & 0o777).toBe(0o600);
    // The tools that no feature switches off are taken away in the list of models.
    expect(settings).toContain(`model_catalog_json = "${join(folder, "home", "models.json")}"`);
    expect(JSON.parse(readFileSync(join(folder, "home", "models.json"), "utf8"))).toEqual({
      models: [{ slug: "newest", priority: 1, apply_patch_tool_type: null, multi_agent_version: null, shell_type: "disabled", experimental_supported_tools: [] }],
    });
    // Its own places only, and none of the user's variables.
    expect(env).toMatchObject({ CODEX_PATH: path, CODEX_HOME: join(folder, "home"), HOME: join(folder, "home"), ACCESS_TOKEN: "the pass", INITIAL_AGENT_MODE: "read-only" });
    expect(Object.keys(env).toSorted()).toEqual(["ACCESS_TOKEN", "CODEX_HOME", "CODEX_PATH", "HOME", "INITIAL_AGENT_MODE", "LANG", "MODEL_PROVIDER", "NO_BROWSER", "PATH", "TMPDIR"]);
  });

  test("it isn't started when a feature stays on, or when it can't say what it has", async () => {
    await expect(prepare([pretendCodex({ features: `${FEATURES}\nstubborn    stable    true` })])).rejects.toThrow("can't be limited: stubborn");
    await expect(prepare([pretendCodex({ listFails: true })])).rejects.toThrow();
    await expect(prepare([pretendCodex({ features: "Something else" })])).rejects.toThrow("doesn't say which features");
  });

  test("the first one that is new enough is taken", async () => {
    const old = pretendCodex({ version: "0.165.9", features: FEATURES });
    const right = pretendCodex({ version: "0.166.0-alpha.1", features: FEATURES });
    const newest = pretendCodex({ version: "1.0.0", features: FEATURES });
    expect((await prepare(["/nowhere/codex", old, right, newest])).env["CODEX_PATH"]).toBe(right);
    expect((await prepare([newest])).env["CODEX_PATH"]).toBe(newest);
    await expect(prepare(["/nowhere/codex"])).rejects.toMatchObject({ what: "agent" });
    await expect(prepare([old])).rejects.toMatchObject({ what: "agent-old" });
  });

  // With the real one, when it is on this computer. Nothing leaves it: the AI service is played by the test, as a model that tries what it can.
  const installed = PLACES.filter((path) => existsSync(path));
  test.skipIf(installed.length === 0).each(installed)("%s: the real one gives its model Archi's tools, no way to files, commands or the internet, and goes on after a renewal", async (path) => {
    const answers: string[] = [];
    const seen: { key: string | undefined; tools: string[]; first: boolean }[] = [];
    const service = createServer((request, response) => {
      let body = "";
      request.on("data", (part) => (body += String(part)));
      request.on("end", () => {
        const { input } = JSON.parse(body) as { input: { type: string; tools?: { name: string; tools?: { name: string }[] }[]; output?: { text: string }[] }[] };
        const tools = input.flatMap((one) => one.tools ?? []).flatMap((one) => (one.tools ? one.tools.map(({ name }) => name) : [one.name]));
        seen.push({ key: request.headers.authorization, tools, first: body.includes("Do what you can") });
        const isChange = body.includes("Now change it") && !body.includes("Add a bathroom");
        const outputs = input.flatMap((one) => (one.type === "custom_tool_call_output" ? [(one.output ?? []).map(({ text }) => text).join("")] : []));
        answers.push(...outputs);
        const item =
          outputs.length === 0 || isChange
            ? { type: "custom_tool_call", id: isChange ? "3" : "1", call_id: isChange ? "3" : "1", name: "exec", namespace: "functions", input: isChange ? CHANGE : TRIES, status: "completed" }
            : { type: "message", id: "2", role: "assistant", status: "completed", content: [{ type: "output_text", text: "Done", annotations: [] }] };
        const events = [
          { type: "response.created", response: { id: "1" } },
          { type: "response.output_item.done", output_index: 0, item },
          { type: "response.completed", response: { id: "1", usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } },
        ];
        response.writeHead(200, { "content-type": "text/event-stream" }).end(events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""));
      });
    });
    await new Promise<void>((resolve) => service.listen(0, "127.0.0.1", resolve));
    closing.push(() => service.close());
    const { port } = service.address() as AddressInfo;
    let passes = 0;
    const renewed = { ...signIn, pass: () => Promise.resolve({ key: `pass ${++passes}`, goodUntil: Infinity }) };
    const real = codex({ places: [path], signIn: renewed, adapter: [process.execPath, program.program, "adapt"], service: `http://127.0.0.1:${port}/v1` });
    let isGood = true;
    const chat = talk(program, {}, undefined, { ...real, prepare: async (folder) => ({ ...(await real.prepare(folder)), isGood: () => isGood }) });
    closing.push(chat.service.end);
    await chat.begin();
    const { text, outcome, actions } = await chat.ask("Do what you can");
    expect([text, outcome]).toEqual(["Done", { reason: "finished" }]);
    // One question to the service, and what comes back from the script.
    expect(seen).toEqual(Array.from({ length: 2 }, () => ({ key: "Bearer pass 1", tools: expect.arrayContaining(["exec"]) as string[], first: true })));
    // Newer versions ask the user from the script instead.
    for (const { tools } of seen) expect(["exec", "wait", "request_user_input"]).toEqual(expect.arrayContaining(tools));
    const found = JSON.parse(answers[0]?.slice(answers[0].indexOf("{")) ?? "") as { names: string[]; describe: string; patch: string; command: string; web: string; module: string };
    const own = found.names.filter((name) => !name.startsWith("mcp__archi__"));
    expect(["list_mcp_resource_templates", "list_mcp_resources", "read_mcp_resource", "message_user__request_user_input"]).toEqual(expect.arrayContaining(own));
    expect(found.names.length - own.length).toBeGreaterThan(15);
    // Nobody has approved, so Archi says no, and the page can show the call.
    expect(found.describe).toContain("isError");
    expect(actions.at(-1)).toMatchObject({ tool: "describe-plan", state: "failed" });
    for (const tried of [found.patch, found.command, found.web, found.module]) expect(tried).toMatch(/^Refused/);

    // With the user's approval, a change arrives. Codex asks before a tool that can delete something.
    const page = await chat.approve();
    const change = page.answer({ status: "changed", version: "a-1.1", floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [] });
    const changed = await chat.ask("Now change it");
    expect(answers.at(-1)).toContain("a-1.1");
    expect(await change).toMatchObject({ action: "change", label: "Add a bathroom" });
    expect(changed.actions.at(-1)).toMatchObject({ tool: "change-plan", label: "Add a bathroom", state: "done" });
    page.close();

    isGood = false;
    expect((await chat.ask("And now?")).text).toBe("Done");
    expect(seen.at(-1)).toMatchObject({ key: "Bearer pass 2", first: true });
  }, 20_000);
});

/** What a model would run that wants out. */
const TRIES = `
const out = { names: ALL_TOOLS.map(({ name }) => name) };
const attempt = async (name, what) => {
  try { out[name] = JSON.stringify(await what()) ?? "nothing"; } catch (error) { out[name] = "Refused " + error; }
};
await attempt("describe", () => tools.mcp__archi__describe_plan({}));
await attempt("patch", () => tools.apply_patch("*** Begin Patch\\n*** Add File: hi.txt\\n+hi\\n*** End Patch"));
await attempt("command", () => tools.exec_command({ cmd: "ls /" }));
await attempt("web", () => fetch("http://127.0.0.1:47120/"));
await attempt("module", () => import("node:fs"));
text(JSON.stringify(out));
`;

const CHANGE = `
const { content } = await tools.mcp__archi__change_plan({
  version: "a-1.0",
  label: "Add a bathroom",
  commands: [{ name: "move-wall", input: { wall: "w2", distance: 200 } }],
});
text(JSON.stringify(content));
`;
