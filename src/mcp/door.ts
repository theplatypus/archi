// Where Archi pages reach the tools: a port that only this computer can use. See contracts/bridge.md.
import { type Server, createServer } from "node:http";
import { type WebSocket, WebSocketServer } from "ws";
import { ports } from "../bridge/messages";

const largestMessage = 1_000_000;
const mostPages = 20;

export interface Door {
  readonly port: number;
  readonly pages: ReadonlySet<WebSocket>;
  readonly close: () => void;
}

/** Nothing when every port is taken. */
export async function openDoor(): Promise<Door | undefined> {
  const server = createServer((_request, response) => response.writeHead(204, { connection: "close" }).end());
  const port = await listen(server);
  if (port === undefined) return undefined;

  const pages = new Set<WebSocket>();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: largestMessage });

  server.on("upgrade", (request, socket, head) => {
    socket.on("error", () => socket.destroy());
    const welcome = request.headers.host === `127.0.0.1:${port}` && fromArchi(request.headers.origin);
    if (!welcome || pages.size >= mostPages) {
      socket.end(`HTTP/1.1 ${welcome ? "503 Service Unavailable" : "403 Forbidden"}\r\nConnection: close\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(request, socket, head, (page) => {
      pages.add(page);
      page.on("close", () => pages.delete(page));
      // The connection closes after an error. Nothing else to do.
      page.on("error", () => {});
    });
  });

  return {
    port,
    pages,
    close: () => {
      for (const page of pages) page.terminate();
      server.close();
      server.closeAllConnections();
    },
  };
}

async function listen(server: Server): Promise<number | undefined> {
  for (const port of ports) {
    const open = await new Promise<boolean>((resolve) => {
      const taken = () => resolve(false);
      server.once("error", taken);
      server.listen(port, "127.0.0.1", () => {
        server.off("error", taken);
        resolve(true);
      });
    });
    if (open) return port;
  }
  return undefined;
}

/** A page from disk has no origin to show. This only keeps ordinary websites away: the code is what counts. */
function fromArchi(origin: string | undefined): boolean {
  return origin === "null" || /^http:\/\/localhost(:\d+)?$/.test(origin ?? "");
}
