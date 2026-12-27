// A program on the first free port of the helper, which says what the test wants.
import { createServer } from "node:http";
import { type WebSocket, WebSocketServer } from "ws";
import { version } from "./assistant";

/** Those of the helper, as in src/bridge/chat.ts. */
const ports = Array.from({ length: 5 }, (_, index) => 47_120 + index);
const nonce = "ab".repeat(16);

export async function pretendChat(greet: (helper: ReturnType<typeof answers>) => void) {
  const server = createServer((_request, response) => response.writeHead(204).end());
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    const next = ([first, ...others]: readonly number[]) => {
      if (first === undefined) return reject(new Error("Every port is taken"));
      server.once("error", () => next(others));
      server.listen(first, "127.0.0.1");
    };
    next(ports);
  });
  const sockets = new WebSocketServer({ server });
  sockets.on("connection", (page) => greet(answers(page)));
  return () => {
    for (const page of sockets.clients) page.terminate();
    server.close();
    server.closeAllConnections();
  };
}

function answers(page: WebSocket) {
  const say = (message: object) => page.send(JSON.stringify(message));
  const on = (hear: (type: string) => void) => page.on("message", (data: Buffer) => hear((JSON.parse(data.toString()) as { type: string }).type));
  return {
    /** Says that it knows the key, without knowing it. */
    lie: (heard: string[]) =>
      on((type) => {
        heard.push(type);
        say({ type: "hello", version, nonce, proof: "00".repeat(32) });
      }),
    /** Something that has nothing to do with Archi. */
    beStranger: () => page.close(),
    beOther: () => on(() => say({ type: "hello", version: "99.0.0" })),
  };
}
