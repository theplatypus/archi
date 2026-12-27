// Where Archi pages reach the chat's helper: a port that only this computer can use. A page is served once it has proved
// that it knows the key of a pairing, or its user has just agreed to one. See contracts/chat.md of the chat.
import { type Server, createServer, get } from "node:http";
import { type WebSocket, WebSocketServer } from "ws";
import { type ChatPageMessage, type HelperMessage, chatPorts, fromChatPage, readChatMessage } from "../bridge/chat";
import { otherVersion, version } from "../bridge/messages";
import { isProof, makeNonce, prove } from "../bridge/proof";
import type { Pairing, Pairings } from "./pairings";

const mostPages = 5;
/** In bytes. The messages themselves are checked in characters, more strictly before the proof. */
const largestPayload = 32_000_000;
/** How the helpers of the same version recognise each other. A website can't read it. */
const NAME = `archi-chat/${version}`;

/** Milliseconds: without a proof, while the user is asked, and without questions after a refusal or after a page that left before the answer. */
export const PATIENCE = { proof: 10_000, answer: 120_000, refused: 30_000, left: 5_000 };

/** What a page that has proved itself may say. */
export type Request = Exclude<ChatPageMessage, { type: "hello" | "proof" | "pair" }>;

export interface Visitor {
  readonly say: (message: HelperMessage) => void;
  readonly close: () => void;
}

export interface Service {
  readonly hear: (request: Request) => void;
  /** The page is gone. */
  readonly end: () => void;
}

export interface DoorSettings {
  readonly pairings: Pairings;
  /** Asks the user in a window of the system whether the page that shows this sign may come in. */
  readonly ask: (sign: string, signal: AbortSignal) => Promise<boolean>;
  readonly serve: (visitor: Visitor) => Service;
  /** After every page that comes or goes. */
  readonly counted?: (pages: number) => void;
  readonly patience?: typeof PATIENCE;
  readonly among?: readonly number[];
}

export interface ChatDoor {
  readonly port: number;
  readonly close: () => void;
}

interface Page {
  readonly socket: WebSocket;
  readonly nonce: string;
  readonly gone: AbortController;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** What it may say next. */
  stage: "hello" | "proof" | "pair" | "asked" | "served";
  /** For its proof. */
  pageNonce: string;
  key: string;
  service?: Service;
}

/** "running" when a helper of this version is there already, and nothing when every port is taken. */
export async function openChatDoor({ pairings, ask, serve, counted, patience = PATIENCE, among = chatPorts }: DoorSettings): Promise<ChatDoor | "running" | undefined> {
  const server = createServer((_request, response) => response.writeHead(204, { connection: "close", server: NAME }).end());
  const found = await listen(server, among);
  if (typeof found !== "number") return found;
  const port = found;
  const pages = new Set<Page>();
  /** Only one window at a time. */
  let isAsking = false;
  let quietUntil = 0;

  const say = ({ socket }: Page, message: HelperMessage) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };

  function dismiss(page: Page): void {
    page.socket.close();
    forget(page);
  }

  function forget(page: Page): void {
    if (!pages.delete(page)) return;
    clearTimeout(page.timer);
    page.gone.abort();
    page.service?.end();
    counted?.(pages.size);
  }

  function giveUpAfter(page: Page, time: number): void {
    clearTimeout(page.timer);
    page.timer = setTimeout(() => dismiss(page), time);
  }

  function welcome(page: Page): void {
    clearTimeout(page.timer);
    page.stage = "served";
    page.service = serve({ say: (message) => say(page, message), close: () => dismiss(page) });
  }

  const factsOf = ({ key, pageNonce, nonce }: Page) => ({ program: "archi-chat", code: key, pageNonce, toolsNonce: nonce, port }) as const;

  async function hear(page: Page, text: string): Promise<void> {
    if (page.stage === "hello" && otherVersion(text) !== undefined) {
      // Without a proof: the page only has to know that the versions differ.
      page.socket.send(JSON.stringify({ type: "hello", version }));
      return dismiss(page);
    }
    const message = readChatMessage(fromChatPage, text, page.stage === "served");
    if (!message || !(await isExpected(page, message))) dismiss(page);
  }

  /** Does what a message asks. False when it has no place at this point. */
  async function isExpected(page: Page, message: ChatPageMessage): Promise<boolean> {
    switch (message.type) {
      case "hello": {
        if (page.stage !== "hello") return false;
        const known = message.pairing === undefined ? undefined : pairings.find(message.pairing);
        if (!known) {
          page.stage = "pair";
          say(page, { type: "hello", version, nonce: page.nonce, unknown: true });
          return true;
        }
        Object.assign(page, { stage: "proof", pageNonce: message.nonce, key: known.key });
        say(page, { type: "hello", version, nonce: page.nonce, proof: await prove({ ...factsOf(page), role: "tools" }) });
        return true;
      }
      case "proof":
        if (page.stage !== "proof" || !(await isProof(message.proof, { ...factsOf(page), role: "page" }))) return false;
        if (pages.has(page)) welcome(page);
        return true;
      case "pair": {
        if (page.stage !== "pair" || isAsking || Date.now() < quietUntil) return false;
        page.stage = "asked";
        // Not waited for, so that nothing else the page says is kept for later.
        void pair(page, message.sign);
        return true;
      }
      default:
        if (page.stage !== "served") return false;
        page.service?.hear(message);
        return true;
    }
  }

  async function pair(page: Page, sign: string): Promise<void> {
    isAsking = true;
    giveUpAfter(page, patience.answer);
    const isAllowed = await ask(sign, page.gone.signal).catch(() => false);
    isAsking = false;
    // Otherwise a website could open one window after the other.
    if (!pages.has(page)) return void (quietUntil = Date.now() + patience.left);
    if (!isAllowed) {
      quietUntil = Date.now() + patience.refused;
      return dismiss(page);
    }
    const pairing: Pairing = pairings.add();
    say(page, { type: "paired", pairing: pairing.id, key: pairing.key });
    welcome(page);
  }

  const sockets = new WebSocketServer({ noServer: true, maxPayload: largestPayload });
  server.on("upgrade", (request, socket, head) => {
    socket.on("error", () => socket.destroy());
    const isWelcome = request.headers.host === `127.0.0.1:${port}` && fromArchi(request.headers.origin);
    if (!isWelcome || pages.size >= mostPages) {
      socket.end(`HTTP/1.1 ${isWelcome ? "503 Service Unavailable" : "403 Forbidden"}\r\nConnection: close\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(request, socket, head, (webSocket) => {
      const page: Page = { socket: webSocket, nonce: makeNonce(), gone: new AbortController(), timer: undefined, stage: "hello", pageNonce: "", key: "" };
      pages.add(page);
      giveUpAfter(page, patience.proof);
      counted?.(pages.size);
      // One message after the other, because checking a proof takes a moment.
      let last = Promise.resolve();
      webSocket.on("message", (data: Buffer) => {
        last = last.then(() => (pages.has(page) ? hear(page, data.toString()) : undefined));
      });
      webSocket.on("close", () => forget(page));
      // The connection closes after an error. Nothing else to do.
      webSocket.on("error", () => {});
    });
  });

  return {
    port,
    close: () => {
      for (const page of pages) {
        page.socket.terminate();
        forget(page);
      }
      server.close();
      server.closeAllConnections();
    },
  };
}

async function listen(server: Server, among: readonly number[]): Promise<number | "running" | undefined> {
  for (const port of among) {
    const isOpen = await new Promise<boolean>((resolve) => {
      const taken = () => resolve(false);
      server.once("error", taken);
      server.listen(port, "127.0.0.1", () => {
        server.off("error", taken);
        resolve(true);
      });
    });
    if (isOpen) return port;
    if ((await nameAt(port)) === NAME) return "running";
  }
  return undefined;
}

/** What the program on a port calls itself. */
function nameAt(port: number): Promise<string | undefined> {
  return new Promise((resolve) => {
    const request = get({ host: "127.0.0.1", port, timeout: 1_000 }, (response) => {
      response.resume();
      resolve(String(response.headers.server));
    });
    request.on("timeout", () => request.destroy());
    request.on("error", () => resolve(undefined));
  });
}

/** A page from disk has no origin to show. This only keeps ordinary websites away: the key is what counts. */
function fromArchi(origin: string | undefined): boolean {
  return origin === "null" || /^http:\/\/localhost(:\d+)?$/.test(origin ?? "");
}
