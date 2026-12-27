// Archi's tools as the agent of the chat gets them. Agents start them several times and stop them at will, while the code
// of a page works once. So the helper holds the connection to the plan, and these only pass requests on to it.
import { createServer as createWebServer, request as send } from "node:http";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import type { Ask, Reply } from "../mcp/door";
import { createServer } from "../mcp/tools";

/**
 * Takes requests in the folder of a conversation, which only the user can open. Not on a port: nothing in a browser can
 * reach it.
 */
export async function takeRequests(socketPath: string, ask: (request: Ask) => Promise<Reply>): Promise<() => void> {
  const server = createWebServer((request, response) => {
    void (async () => {
      const parts: Buffer[] = [];
      for await (const part of request) parts.push(part as Buffer);
      // From our own tools, and the page checks it again.
      const reply = await ask(JSON.parse(Buffer.concat(parts).toString()) as Ask);
      response.end(JSON.stringify(reply));
    })().catch(() => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(socketPath, resolve);
  });
  return () => {
    server.close();
    server.closeAllConnections();
  };
}

/** The role of the program that the agent starts. It ends when the agent does. */
export function serveTools(socketPath: string): void {
  serveStdio(() => createServer({ ask: (request) => passOn(socketPath, request) }));
  process.stdin.on("end", () => process.exit());
  process.stdin.on("close", () => process.exit());
}

function passOn(socketPath: string, ask: Ask): Promise<Reply> {
  return new Promise((resolve) => {
    const over = () => resolve({ status: "not-connected" });
    const request = send({ socketPath, method: "POST" }, (response) => {
      let text = "";
      response.setEncoding("utf8");
      response.on("data", (part: string) => (text += part));
      response.on("end", () => resolve(JSON.parse(text) as Reply));
      response.on("error", over);
    });
    request.on("error", over);
    request.end(JSON.stringify(ask));
  });
}
