// Codex, and everything that only it needs. It uses the ChatGPT plan of the user, with a pass that Archi Chat has got from OpenAI.
import { execFile } from "node:child_process";
import { accessSync, constants, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { type Agent, INSTRUCTIONS, Lacks, TOOLS_NAME } from "../agent";
import type { SignIn } from "./chatgpt-sign-in";

const run = promisify(execFile);

/** Where its installer and the ChatGPT app put it. OpenAI doesn't promise these places. */
export const PLACES = [
  join(homedir(), ".local/bin/codex"),
  "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex",
  "/Applications/ChatGPT.app/Contents/Resources/codex",
];

const OLDEST = [0, 166];

/**
 * The only features that may stay on. Everything else is switched off, also what a later Codex brings and Archi doesn't know.
 * Current models call every tool through `code_mode_host`, a JavaScript without files, programs or network. The other two can't be
 * switched off. Codex would offer commands through `unified_exec`, but the list of models says that there is no shell.
 * Through `tool_call_mcp_elicitation`, Codex asks before a tool that can delete something, and `acp.ts` answers. Without it, Codex cancels
 * every change of the plan.
 */
const HARMLESS: readonly string[] = ["code_mode_host", "unified_exec", "daemon_updates", "tool_call_mcp_elicitation"];

const MODELS = "models.json";

const SERVICE = "https://api.openai.com/v1";

export interface CodexSettings {
  readonly signIn: SignIn;
  /** What starts the role of `adapt`. */
  readonly adapter: readonly string[];
  readonly places?: readonly string[];
  readonly service?: string;
}

/** From the Agent Client Protocol to that of Codex. Runs as a program of its own. */
export async function adapt(): Promise<void> {
  // @ts-expect-error It has no types: importing it is all there is to do.
  await import("@agentclientprotocol/codex-acp");
}

export function codex({ signIn, adapter, places = PLACES, service = SERVICE }: CodexSettings): Agent {
  return {
    name: "Codex",
    signIn: signIn.open,
    async prepare(folder) {
      const path = await find(places);
      const pass = await signIn.pass();
      if (!pass) throw new Lacks("sign-in");
      const home = join(folder, "home");
      const scratch = join(folder, "tmp");
      for (const each of [home, scratch]) mkdirSync(each, { recursive: true, mode: 0o700 });
      const env = { PATH: "/usr/bin:/bin:/usr/sbin:/sbin", HOME: home, CODEX_HOME: home, TMPDIR: scratch, LANG: "en_US.UTF-8" };
      await limit(path, home, env, service);
      const [command = "", ...args] = adapter;
      return {
        command,
        args,
        env: { ...env, CODEX_PATH: path, INITIAL_AGENT_MODE: "read-only", MODEL_PROVIDER: "openai_chatgpt_plan", NO_BROWSER: "1", ACCESS_TOKEN: pass.key },
        isGood: () => pass.goodUntil > Date.now(),
      };
    },
    readCall(input) {
      const call = calls.safeParse(input).data;
      if (!call || call.server !== TOOLS_NAME) return undefined;
      const label = labels.safeParse(call.arguments).data?.label;
      return { tool: call.tool.slice(0, 100), ...(label !== undefined && { label: label.slice(0, 1_000) }) };
    },
    readFailure(error) {
      const { code, data } = failures.safeParse(error).data ?? {};
      if (code === AUTH_REQUIRED) {
        signIn.forget();
        return new Lacks("sign-in");
      }
      if (code === LIMIT_REACHED) {
        const until = Date.parse(data?.resetsAt ?? "");
        return { reason: "limit", ...(until > 0 && { until }) };
      }
      const kind = typeof data?.codexErrorInfo === "object" ? Object.keys(data.codexErrorInfo ?? {})[0] : undefined;
      return { reason: kind !== undefined && UNREACHABLE.includes(kind) ? "offline" : "failed" };
    },
  };
}

const calls = z.looseObject({ server: z.string(), tool: z.string(), arguments: z.unknown() });
const labels = z.looseObject({ label: z.string() });
const failures = z.looseObject({
  code: z.number(),
  data: z.looseObject({ resetsAt: z.string().optional().catch(undefined), codexErrorInfo: z.union([z.string(), z.record(z.string(), z.unknown())]).optional().catch(undefined) }).optional().catch(undefined),
});
const AUTH_REQUIRED = -32_000;
const LIMIT_REACHED = -32_003;
const UNREACHABLE = ["httpConnectionFailed", "responseStreamConnectionFailed", "responseStreamDisconnected"];

/** The first one that is new enough. */
async function find(places: readonly string[]): Promise<string> {
  let isOld = false;
  for (const path of places) {
    try {
      accessSync(path, constants.X_OK);
      const { stdout } = await run(path, ["--version"], { timeout: 10_000 });
      const [major = 0, minor = 0] = (/(\d+)\.(\d+)/.exec(stdout) ?? []).slice(1).map(Number);
      if (major > (OLDEST[0] ?? 0) || (major === OLDEST[0] && minor >= (OLDEST[1] ?? 0))) return path;
      isOld = true;
    } catch {
      // Not there, or not a program.
    }
  }
  throw new Lacks(isOld ? "agent-old" : "agent");
}

const catalog = z.looseObject({ models: z.array(z.looseObject({ slug: z.string() })).min(1) });

/**
 * Codex gives each model tools that no feature switches off: to change files, to start other agents, to tell the time. They are in its
 * list of models, so it gets its own list back without them.
 */
async function listModels(path: string, env: Readonly<Record<string, string>>): Promise<string> {
  const { stdout } = await run(path, ["debug", "models", "--bundled"], { env, timeout: 10_000, maxBuffer: 50_000_000 });
  const { models } = catalog.parse(JSON.parse(stdout));
  const none = { apply_patch_tool_type: null, multi_agent_version: null, experimental_supported_tools: [], shell_type: "disabled" };
  return JSON.stringify({ models: models.map((model) => ({ ...model, ...none })) });
}

/** Writes the settings before the first start: otherwise Codex begins to download its plugins. Then looks whether they hold. */
async function limit(path: string, home: string, env: Readonly<Record<string, string>>, service: string): Promise<void> {
  const list = async () => {
    const { stdout } = await run(path, ["features", "list"], { env, timeout: 10_000 });
    const features = stdout.split("\n").flatMap((line) => {
      const [, name = "", stage = "", isOn] = /^(\S+)\s+(.+?)\s+(true|false)\s*$/.exec(line) ?? [];
      return name === "" ? [] : [{ name, isOn: isOn === "true" && stage !== "removed" }];
    });
    if (features.length === 0) throw new Error("Codex doesn't say which features it has");
    return features.filter(({ name, isOn }) => isOn && !HARMLESS.includes(name)).map(({ name }) => name);
  };
  const write = (text: string) => writeFileSync(join(home, "config.toml"), text, { mode: 0o600 });
  write(settings([], service));
  const [on, models] = await Promise.all([list(), listModels(path, env)]);
  writeFileSync(join(home, MODELS), models, { mode: 0o600 });
  write(`model_catalog_json = ${JSON.stringify(join(home, MODELS))}\n${settings(on, service)}`);
  const left = await list();
  if (left.length > 0) throw new Error(`Codex can't be limited: ${left.join(", ")}`);
}

/** Texts and lists look the same in TOML and in JSON. */
const settings = (off: readonly string[], service: string) => `
model_provider = "openai_chatgpt_plan"
model_reasoning_effort = "low"
web_search = "disabled"
sandbox_mode = "read-only"
developer_instructions = ${JSON.stringify(INSTRUCTIONS)}

[model_providers.openai_chatgpt_plan]
name = "ChatGPT plan"
base_url = ${JSON.stringify(service)}
env_key = "ACCESS_TOKEN"
wire_api = "responses"
requires_openai_auth = false
supports_websockets = false

[features]
${["plugins", "remote_plugin", "apps", ...off.filter((name) => !["plugins", "remote_plugin", "apps"].includes(name))].map((name) => `${JSON.stringify(name)} = false`).join("\n")}
`;
