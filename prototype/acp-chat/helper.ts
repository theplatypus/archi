// Serves Archi with a chat on this computer, and passes the chat on to the user's own agent.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import { resolve } from "node:path";
import { type WebSocket, WebSocketServer } from "ws";
import { type Ask, type Door, type Outcome, openDoor } from "../../src/mcp/door";
import { type Agent, startAgent } from "./agent";
import type { FromHelper, FromPage } from "./messages";

const PORT = Number(process.env["PORT"] ?? 47_120);
const HOST = `localhost:${PORT}`;
/** Only whoever has the printed address may use the agent: not another website, nor another user of this computer. */
const key = randomBytes(16).toString("hex");
const page = readFileSync(resolve(import.meta.dirname, "index.html"));
const log = (line: string) => process.env["ARCHI_LOG"] && console.error(`${new Date().toISOString()} ${line}`);

/** The open chats, by the key that their tools have. */
const chats = new Map<string, (request: Ask) => ReturnType<Door["ask"]>>();

/** A request of Archi's tools, on its way to the page. */
async function passOn(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const ask = chats.get(request.headers.authorization?.replace(/^Bearer /, "") ?? "");
  if (!ask) return void response.writeHead(403).end();
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  const reply = await ask(JSON.parse(Buffer.concat(parts).toString()) as Ask);
  response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
}

const server = createServer((request, response) => {
  if (request.headers.host === `127.0.0.1:${PORT}` && request.method === "POST" && request.url === "/ask") {
    return void passOn(request, response).catch(() => response.destroy());
  }
  if (request.headers.host !== HOST || request.method !== "GET" || request.url !== "/") return void response.writeHead(404).end();
  response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" }).end(page);
});

const sockets = new WebSocketServer({ noServer: true, maxPayload: 100_000 });
server.on("upgrade", (request, socket, head) => {
  socket.on("error", () => socket.destroy());
  if (request.headers.host !== HOST || request.headers.origin !== `http://${HOST}`) return void socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
  sockets.handleUpgrade(request, socket, head, serve);
});

const agents = new Set<Agent>();

function serve(socket: WebSocket): void {
  let starting = false;
  let agent: Agent | undefined;
  let door: Door | undefined;
  const toolsKey = randomBytes(16).toString("hex");
  let isBusy = false;
  const say = (message: FromHelper) => socket.readyState === socket.OPEN && socket.send(JSON.stringify(message));

  async function hear(message: FromPage): Promise<void> {
    if (message.type === "start" && !starting && isKey(message.key)) {
      starting = true;
      const opened = await openDoor();
      if (!opened) throw new Error("Too many assistants use Archi's tools. Close one and start again.");
      door = opened;
      const entered = enter(opened, String(message.code));
      chats.set(toolsKey, async (request) => {
        // The user may still be choosing. Agents wait for a tool for about a minute.
        await Promise.race([entered, new Promise((resolve) => setTimeout(resolve, 40_000).unref())]);
        return opened.ask(request);
      });
      const started = await startAgent({ address: `http://127.0.0.1:${PORT}/ask`, key: toolsKey }, log);
      if (socket.readyState !== socket.OPEN) return started.close();
      agent = started;
      agents.add(started);
      say({ type: "ready", name: started.name });
    } else if (message.type === "prompt" && agent && !isBusy) {
      isBusy = true;
      try {
        // The adapter takes a text that starts with a slash for one of its own commands.
        const text = String(message.text).trim();
        say({ type: "done", reason: await agent.prompt(text.startsWith("/") ? `The user wrote: ${text}` : text, say) });
      } finally {
        isBusy = false;
      }
    } else if (message.type === "stop" && agent) agent.cancel();
    else socket.close();
  }

  socket.on("message", (data: Buffer) => {
    void (async () => hear(JSON.parse(data.toString()) as FromPage))().catch((error: unknown) => {
      log(String(error));
      say({ type: "failed", message: error instanceof Error ? error.message : String(error) });
      if (!agent) socket.close();
    });
  });
  socket.on("error", () => {});
  socket.on("close", () => {
    chats.delete(toolsKey);
    door?.close();
    if (!agent) return;
    agents.delete(agent);
    agent.close();
  });
}

/** Knows the page by its code. The user still approves there. */
async function enter(door: Door, code: string): Promise<Outcome> {
  for (;;) {
    const outcome = await door.connect(code, "Codex");
    if (outcome.status !== "waiting") return outcome;
  }
}

function isKey(given: unknown): boolean {
  const [a, b] = [Buffer.from(String(given)), Buffer.from(key)];
  return a.length === b.length && timingSafeEqual(a, b);
}

server.listen(PORT, "127.0.0.1", () => console.log(`Archi with a chat: http://${HOST}/#${key}`));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    for (const agent of agents) agent.close();
    process.exit(0);
  });
}
