// An agent played by a test, as a program of its own that speaks ACP. What it does is what the message says.
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const BATHROOM = [
  { name: "add-wall", input: { from: { wall: "w1", distance: 3_000 }, to: { x: 3_000, y: 2_000, newCorner: "corner" }, kind: "partition", newWall: "right" } },
  { name: "add-wall", input: { from: { corner: "corner" }, to: { wall: "w4", distance: 6_000 }, kind: "partition", newWall: "below" } },
  { name: "name-room", input: { x: 1_500, y: 1_000, name: "Bathroom" } },
];

/** The cabinet is higher than the window starts, which is allowed and comes with a warning. */
const CABINET = [
  { name: "place-opening", input: { kind: "window", wall: "w1", at: 5_000, aboveFloor: 700, newOpening: "low" } },
  { name: "place-piece", input: { kind: "base-cabinet", place: { wall: "w1", side: "right", at: 5_000 }, newPiece: "cabinet" } },
];

let plan: Client | undefined;
let calls = 0;
let stop = () => {};

async function useTools([server]: readonly acp.McpServer[] = []): Promise<void> {
  if (!server || !("command" in server)) throw new Error("No tools were given");
  plan = new Client({ name: "Pretend", version: "1.0.0" });
  await plan.connect(new StdioClientTransport({ command: server.command, args: server.args, stderr: "ignore" }));
}

const app = acp
  .agent({ name: "pretend-agent" })
  .onRequest(acp.methods.agent.initialize, () => ({
    protocolVersion: acp.PROTOCOL_VERSION,
    agentInfo: { name: "pretend", title: "Codex", version: "1.0.0" },
    agentCapabilities: { promptCapabilities: { image: process.env["BLIND"] === undefined }, sessionCapabilities: { resume: {} } },
  }))
  .onRequest(acp.methods.agent.session.new, async ({ params }) => {
    await useTools(params.mcpServers);
    return { sessionId: "one" };
  })
  .onRequest(acp.methods.agent.session.resume, async ({ params }) => {
    await useTools(params.mcpServers);
    calls = 100;
    return {};
  })
  .onNotification(acp.methods.agent.session.cancel, () => stop())
  .onRequest(acp.methods.agent.session.prompt, async ({ params: { sessionId, prompt }, client }) => {
    const update = (change: acp.SessionUpdate) => client.notify(acp.methods.client.session.update, { sessionId, update: change });
    const say = (text: string, messageId?: string) => update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text }, ...(messageId && { messageId }) });
    const announce = async (server: string, tool: string, given: object = {}) => {
      const toolCallId = `call-${++calls}`;
      await update({ sessionUpdate: "tool_call", toolCallId, title: tool, status: "in_progress", rawInput: { server, tool, arguments: given } });
      return toolCallId;
    };
    /** Uses a tool of Archi, as the agent shows it. */
    const use = async (tool: string, given: Record<string, unknown> = {}) => {
      const toolCallId = await announce("archi", tool, given);
      const result = await plan?.callTool({ name: tool, arguments: given });
      await update({ sessionUpdate: "tool_call_update", toolCallId, status: result?.isError ? "failed" : "completed" });
      return (result?.content ?? []).map((part) => (part.type === "text" ? part.text : "")).join("\n");
    };
    const askFor = async (toolCallId: string) => {
      const options = [
        { optionId: "always", kind: "allow_always", name: "Always" },
        { optionId: "yes", kind: "allow_once", name: "Yes" },
        { optionId: "no", kind: "reject_once", name: "No" },
      ] as const;
      const { outcome } = await client.request(acp.methods.client.session.requestPermission, { sessionId, toolCall: { toolCallId }, options: [...options] }) as acp.RequestPermissionResponse;
      return outcome.outcome === "selected" ? outcome.optionId : "cancelled";
    };
    const add = async () => {
      const { version } = JSON.parse(await use("describe-plan")) as { version: string };
      return use("change-plan", { version, label: "Add a bathroom", commands: BATHROOM });
    };

    const last = prompt.at(-1);
    const text = last?.type === "text" ? last.text : "";
    switch (text) {
      case "Look at my plan":
        await say(await use("describe-plan"));
        break;
      case "Add a bathroom":
        await say("I'll look at the plan first.", "a");
        await add();
        await say("There is a bathroom now, 3 by 2 metres.", "b");
        break;
      case "Put a cabinet before a window": {
        const { version } = JSON.parse(await use("describe-plan")) as { version: string };
        const { warnings } = JSON.parse(await use("change-plan", { version, label: "Add a cabinet", commands: CABINET })) as { warnings: { message: string }[] };
        await say(warnings.map(({ message }) => message).join(", ") || "No warning came.");
        break;
      }
      case "Make this one 90 cm wide": {
        const { version, selected } = JSON.parse(await use("describe-plan")) as { version: string; selected: { id: string; kind: string }[] };
        const [one] = selected;
        await use("change-plan", { version, label: "Widen it", commands: [{ name: "set-piece", input: { piece: one?.id, width: 900 } }] });
        await say(`Selected: ${selected.map(({ id, kind }) => `${kind} ${id}`).join(", ") || "nothing"}`);
        break;
      }
      case "What have you got?":
        await say(JSON.stringify({ env: process.env, folder: process.cwd(), files: readdirSync("."), tools: (await plan?.listTools())?.tools.map(({ name }) => name), pid: process.pid }));
        break;
      case "May you?":
        await say([await askFor(await announce("archi", "describe-plan")), await askFor(await announce("other", "describe-plan")), await askFor("never-announced")].join(" "));
        break;
      case "Do forbidden things": {
        // Whatever ACP lets an agent ask of a page.
        const tries = [
          () => client.request(acp.methods.client.fs.readTextFile, { sessionId, path: "/etc/hosts" }),
          () => client.request(acp.methods.client.fs.writeTextFile, { sessionId, path: "/tmp/archi-was-here", content: "" }),
          () => client.request(acp.methods.client.terminal.create, { sessionId, command: "ls" }),
        ];
        const results = await Promise.all(tries.map((one) => one().then(() => "done", () => "refused")));
        await announce("shell", "ls");
        await say(results.join(" "));
        break;
      }
      case "Start others": {
        const [first, second] = [1, 2].map(() => spawn("/bin/sh", ["-c", "trap '' TERM INT HUP; sleep 600"], { stdio: "ignore" }));
        await say(JSON.stringify({ pids: [process.pid, first?.pid, second?.pid], folder: process.cwd() }));
        break;
      }
      case "Take your time":
        await say("Thinking");
        await new Promise<void>((resolve) => (stop = resolve));
        return { stopReason: "cancelled" };
      case "Never stop":
        await say("Thinking");
        await new Promise(() => {});
        break;
      case "Crash":
        process.exit(1);
        break;
      case "Reach the limit":
        throw new acp.RequestError(-32_003, "Quota exceeded", { resetsAt: "2030-01-01T10:00:00Z" });
      case "Lose the connection":
        throw new acp.RequestError(-32_603, "Internal error", { codexErrorInfo: { responseStreamDisconnected: { httpStatusCode: null } } });
      case "Fail":
        throw new acp.RequestError(-32_603, "Internal error");
      case "Forget me":
        throw new acp.RequestError(-32_000, "Authentication required");
      default:
        if (text.startsWith("Repeat ")) {
          await say(text.slice("Repeat ".length));
          break;
        }
        await say(JSON.stringify({ heard: prompt.map((part) => (part.type === "image" ? `${part.mimeType} ${part.data}` : part.type === "text" ? part.text : part.type)), calls, key: process.env["ACCESS_TOKEN"] }));
    }
    return { stopReason: "end_turn" };
  });

const connection = app.connect(acp.ndJsonStream(Writable.toWeb(process.stdout) as WritableStream<Uint8Array>, Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>));
// Like Codex, it ends when nobody speaks to it any more.
void connection.closed.then(() => process.exit());
