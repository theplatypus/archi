// Starts the user's own Codex over ACP, with Archi's tools and nothing else. Any other ACP agent could take its place:
// only `codex()` below knows Codex.
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk";

export const TOOLS_NAME = "archi-chat";

const INSTRUCTIONS =
  `You are the assistant inside Archi, a floor planner, and answer in its small chat panel. Work only with the ${TOOLS_NAME} tools. ` +
  "They are already connected to the plan on the user's screen: never call connect and never ask for a code. " +
  "Keep answers to a few short sentences, in the user's language, as plain text without Markdown, file paths, ids or code.";

/** What the page hears. */
export type AgentEvent =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "tool"; readonly id: string; readonly title?: string; readonly status?: string }
  | { readonly type: "denied"; readonly title: string };

interface Program {
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
}

/** npm puts the adapter's own Codex first, which is left out when installing. */
const find = (program: string) => spawnSync("which", ["-a", program], { encoding: "utf8" }).stdout.split("\n").find((path) => path && !path.includes("node_modules"));

/** Codex with everything switched off that isn't Archi's: shell, web, files, apps, plugins and the user's own MCP servers. */
function codex(): Program {
  const path = find("codex");
  if (!path) throw new Error("Codex isn't on this computer yet. Install it from openai.com/codex, sign in, then start again.");
  if (spawnSync(path, ["login", "status"]).status !== 0) throw new Error("Codex isn't signed in. Open a terminal, type: codex login. Then start again.");
  const listed = JSON.parse(execFileSync(path, ["mcp", "list", "--json", "--disable", "plugins", "--disable", "apps"], { encoding: "utf8" })) as { name: string }[];
  const off = [
    "shell_tool", "unified_exec", "apps", "plugins", "hooks", "image_generation", "view_image", "multi_agent", "goals",
    "browser_use", "browser_use_external", "browser_use_full_cdp_access", "computer_use", "in_app_browser", "tool_suggest",
    "code_mode_host", "sleep_tool", "skill_mcp_dependency_install", "workspace_dependencies",
  ];
  const config = {
    web_search: "disabled",
    model_reasoning_effort: "low",
    developer_instructions: INSTRUCTIONS,
    features: Object.fromEntries(off.map((name) => [name, false])),
    mcp_servers: Object.fromEntries(listed.map(({ name }) => [name, { enabled: false }])),
  };
  return {
    command: process.execPath,
    args: [resolve(import.meta.dirname, import.meta.dirname.endsWith("out") ? ".." : ".", "node_modules/@agentclientprotocol/codex-acp/dist/index.js")],
    env: { CODEX_PATH: path, CODEX_CONFIG: JSON.stringify(config), INITIAL_AGENT_MODE: "read-only", NO_BROWSER: "1" },
  };
}

export interface Agent {
  readonly name: string;
  readonly prompt: (text: string, tell: (event: AgentEvent) => void) => Promise<string>;
  readonly cancel: () => void;
  readonly close: () => void;
}

/** `tools` is where Archi's tools pass requests on, and what opens it. */
export async function startAgent(tools: { readonly address: string; readonly key: string }, log: (line: string) => void): Promise<Agent> {
  const { command, args, env } = codex();
  // An empty folder: nothing to read, even if something could.
  const cwd = mkdtempSync(join(tmpdir(), "archi-chat-"));
  // Without the user's API keys, so that it is their plan that answers.
  const { PATH = "", HOME = "", USER = "", LANG = "", TMPDIR = "", CODEX_HOME } = process.env;
  const child: ChildProcess = spawn(command, args, {
    cwd,
    env: { PATH, HOME, USER, LANG, TMPDIR, ...(CODEX_HOME && { CODEX_HOME }), ...env },
    stdio: ["pipe", "pipe", "pipe"],
  });
  child.stderr?.on("data", (data: Buffer) => log(`agent: ${data.toString().trim()}`));
  if (!child.stdin || !child.stdout) throw new Error("The agent has no input or output");

  let tell: (event: AgentEvent) => void = () => {};
  /** Calls that the agent has announced as one of Archi's tools. When it asks for permission, it only repeats their id. */
  const ours = new Set<string>();
  const connection = acp
    .client({ name: "archi-chat" })
    .onRequest(acp.methods.client.session.requestPermission, ({ params }) => {
      log(`asks: ${JSON.stringify(params)}`);
      const { toolCall, options } = params;
      const allowed = ours.has(toolCall.toolCallId);
      const option = options.find(({ kind }) => kind === (allowed ? "allow_once" : "reject_once"));
      if (!allowed) tell({ type: "denied", title: toolCall.title ?? "Something else than Archi" });
      return { outcome: option ? { outcome: "selected", optionId: option.optionId } : { outcome: "cancelled" } };
    })
    .onNotification(acp.methods.client.session.update, ({ params }) => {
      const { update } = params;
      if (update.sessionUpdate !== "agent_message_chunk") log(`update: ${JSON.stringify(update).slice(0, 600)}`);
      if (update.sessionUpdate === "agent_message_chunk" && update.content.type === "text") tell({ type: "text", text: update.content.text });
      if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") {
        const { toolCallId: id, title, status } = update;
        if (update.sessionUpdate === "tool_call" && isArchi(update.rawInput)) ours.add(id);
        tell({ type: "tool", id, ...(title && { title }), ...(status && { status }) });
      }
    })
    .connect(acp.ndJsonStream(Writable.toWeb(child.stdin) as WritableStream<Uint8Array>, Readable.toWeb(child.stdout) as ReadableStream<Uint8Array>));

  const close = () => {
    connection.close();
    child.kill();
    rmSync(cwd, { recursive: true, force: true });
  };
  try {
    const { agentInfo, protocolVersion } = await connection.agent.request(acp.methods.agent.initialize, {
      protocolVersion: acp.PROTOCOL_VERSION,
      clientCapabilities: {},
      clientInfo: { name: "archi-chat", version: "0.0.0" },
    });
    log(`initialized: ${JSON.stringify({ agentInfo, protocolVersion })}`);
    const { sessionId } = await connection.agent.request(acp.methods.agent.session.new, {
      cwd,
      mcpServers: [
        {
          name: TOOLS_NAME,
          command: process.execPath,
          args: [resolve(import.meta.dirname, import.meta.dirname.endsWith("out") ? "tools.mjs" : "out/tools.mjs")],
          env: [
            { name: "ARCHI_ASK", value: tools.address },
            { name: "ARCHI_KEY", value: tools.key },
          ],
        },
      ],
    });
    return {
      name: agentInfo?.title ?? agentInfo?.name ?? "Agent",
      async prompt(text, listener) {
        tell = listener;
        const { stopReason } = await connection.agent.request(acp.methods.agent.session.prompt, { sessionId, prompt: [{ type: "text", text }] });
        return stopReason;
      },
      cancel: () => void connection.agent.notify(acp.methods.agent.session.cancel, { sessionId }),
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}

/** Codex says in the input of a call which server it goes to. Another agent may say it elsewhere: its calls are then refused. */
const isArchi = (input: unknown): boolean => (input as { readonly server?: unknown } | undefined)?.server === TOOLS_NAME;
