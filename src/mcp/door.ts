// Where Archi pages reach the tools: a port that only this computer can use. At most one page is connected, after it
// has proved that it knows the code and its user has approved. See contracts/bridge.md.
import { type Server, createServer } from "node:http";
import { type WebSocket, WebSocketServer } from "ws";
import {
  type ByeReason,
  type PageMessage,
  type Permission,
  type Request,
  type Result,
  type ToolsMessage,
  fromPage,
  largestMessage,
  otherVersion,
  ports,
  readMessage,
  version,
} from "../bridge/messages";
import { isProof, makeNonce, prove, readCode } from "../bridge/proof";

const mostPages = 20;

/** Milliseconds to wait for a page with the code, and for an answer. Assistants give up after a minute. */
const PATIENCE = { find: 10_000, answer: 50_000 };

export type Outcome =
  | { readonly status: "connected"; readonly permission: Permission }
  | { readonly status: "refused" | "waiting" | "no-code" | "wrong-code" | "nobody" }
  | { readonly status: "other-version"; readonly version: string };

type WithoutId<R> = R extends unknown ? Omit<R, "id" | "type"> : never;
export type Ask = WithoutId<Request>;
export type Reply = Result | { readonly status: "not-connected" | "waiting" | "no-answer" | "too-large" };

export interface Door {
  readonly port: number;
  /** Connects the page that shows this code, if its user agrees. */
  readonly connect: (code: string, name: string) => Promise<Outcome>;
  readonly ask: (request: Ask) => Promise<Reply>;
  readonly close: () => void;
}

/** One use of a code: the pages that arrive are tried with it until one proves that it is the right one. */
interface Attempt {
  readonly code: string;
  readonly name: string;
  /** What to say if no page is the right one. */
  failure: Outcome;
  readonly end: (outcome: Outcome) => void;
}

interface Page {
  readonly socket: WebSocket;
  readonly toolsNonce: string;
  /** Missing until it has said hello. */
  nonce?: string;
  /** The attempt it is being tried with. */
  tried?: Attempt;
  /** The code it has proved to know. */
  code?: string;
  permission?: Permission;
  readonly questions: Map<number, (reply: Reply) => void>;
}

/** Nothing when every port is taken. */
export async function openDoor(patience = PATIENCE, among = ports): Promise<Door | undefined> {
  const server = createServer((_request, response) => response.writeHead(204, { connection: "close" }).end());
  const found = await listen(server, among);
  if (found === undefined) return undefined;
  const port = found;

  const pages = new Set<Page>();
  let attempt: Attempt | undefined;
  /** Has the code, and waits for its user. */
  let asked: Page | undefined;
  /** Whoever waits for that user. */
  let waiting: ((outcome: Outcome) => void)[] = [];
  let current: Page | undefined;
  let questions = 0;

  const say = ({ socket }: Page, message: ToolsMessage) => socket.send(JSON.stringify(message));

  function dismiss(page: Page, reason?: ByeReason): void {
    if (reason) say(page, { type: "bye", reason });
    page.socket.close();
    forget(page);
  }

  function forget(page: Page): void {
    pages.delete(page);
    if (page === current) current = undefined;
    if (page === asked) {
      asked = undefined;
      decide({ status: "refused" });
    }
    for (const reply of page.questions.values()) reply({ status: "not-connected" });
    page.questions.clear();
  }

  function decide(outcome: Outcome): void {
    for (const tell of waiting.splice(0)) tell(outcome);
  }

  const factsOf = ({ nonce = "", toolsNonce }: Page, { code }: Attempt) => ({ code, pageNonce: nonce, toolsNonce, port });

  async function tryWith(page: Page, given: Attempt): Promise<void> {
    page.tried = given;
    const proof = await prove({ ...factsOf(page, given), role: "tools" });
    if (pages.has(page)) say(page, { type: "hello", version, nonce: page.toolsNonce, name: given.name, proof });
  }

  async function hear(page: Page, text: string): Promise<void> {
    const other = page.nonce === undefined ? otherVersion(text) : undefined;
    if (other !== undefined) {
      if (attempt) attempt.failure = { status: "other-version", version: other };
      // Without a proof: the page only has to know which side is older.
      page.socket.send(JSON.stringify({ type: "hello", version }));
      return dismiss(page);
    }
    const message = readMessage(fromPage, text);
    if (!message || !(await isExpected(page, message))) dismiss(page);
  }

  /** Does what a message asks. False when it has no place at this point. */
  async function isExpected(page: Page, message: PageMessage): Promise<boolean> {
    switch (message.type) {
      case "hello":
        if (page.nonce !== undefined) return false;
        page.nonce = message.nonce;
        if (attempt) await tryWith(page, attempt);
        return true;
      case "proof": {
        const { tried } = page;
        if (!tried || page.code !== undefined) return false;
        if (!(await isProof(message.proof, { ...factsOf(page, tried), role: "page" }))) {
          tried.failure = { status: "wrong-code" };
          return false;
        }
        // Another page was faster, or the time is over.
        if (tried !== attempt || !pages.has(page)) return false;
        page.code = tried.code;
        if (asked) dismiss(asked, "replaced");
        asked = page;
        attempt = undefined;
        tried.end({ status: "waiting" });
        return true;
      }
      case "approved":
        if (page !== asked) return false;
        if (current) dismiss(current, "replaced");
        [current, asked] = [page, undefined];
        page.permission = message.permission;
        decide({ status: "connected", permission: message.permission });
        return true;
      case "permission":
        page.permission = message.permission;
        return page === current;
      case "answer":
        page.questions.get(message.id)?.(message.result);
        return page.questions.delete(message.id) || page === current;
      case "bye":
        if (message.reason === "wrong-code" && page.tried) page.tried.failure = { status: "wrong-code" };
        return false;
    }
  }

  const sockets = new WebSocketServer({ noServer: true, maxPayload: largestMessage });
  server.on("upgrade", (request, socket, head) => {
    socket.on("error", () => socket.destroy());
    const isWelcome = request.headers.host === `127.0.0.1:${port}` && fromArchi(request.headers.origin);
    if (!isWelcome || pages.size >= mostPages) {
      socket.end(`HTTP/1.1 ${isWelcome ? "503 Service Unavailable" : "403 Forbidden"}\r\nConnection: close\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(request, socket, head, (webSocket) => {
      const page: Page = { socket: webSocket, toolsNonce: makeNonce(), questions: new Map() };
      pages.add(page);
      // One message after the other, because checking a proof takes a moment.
      let last = Promise.resolve();
      webSocket.on("message", (data: Buffer) => {
        last = last.then(() => (pages.has(page) ? hear(page, data.toString()) : undefined));
      });
      webSocket.on("close", () => void last.then(() => forget(page)));
      // The connection closes after an error. Nothing else to do.
      webSocket.on("error", () => {});
    });
  });

  async function connect(text: string, name: string): Promise<Outcome> {
    const code = readCode(text);
    if (code === undefined) return { status: "no-code" };
    // Each may already be so when the same code is given again after "waiting".
    const isConnected = () => current?.code === code;
    const isAsked = () => asked?.code === code;
    if (!isConnected() && !isAsked()) {
      attempt?.end({ status: "nobody" });
      const outcome = await new Promise<Outcome>((resolve) => {
        const given: Attempt = { code, name, failure: { status: "nobody" }, end: resolve };
        attempt = given;
        for (const page of pages) if (page.nonce !== undefined && page.code === undefined) void tryWith(page, given);
        setTimeout(() => {
          if (attempt === given) attempt = undefined;
          resolve(given.failure);
        }, patience.find).unref();
      });
      if (outcome.status !== "waiting") return outcome;
    }
    if (isConnected()) return { status: "connected", permission: current?.permission ?? "look" };
    if (!isAsked()) return { status: "refused" };
    return new Promise((resolve) => {
      waiting.push(resolve);
      setTimeout(resolve, patience.answer - patience.find, { status: "waiting" }).unref();
    });
  }

  async function ask(request: Ask): Promise<Reply> {
    const page = current;
    if (!page) return { status: asked ? "waiting" : "not-connected" };
    const id = ++questions;
    // The page would take it for something else than the tools, and leave.
    if (JSON.stringify({ type: "request", id, ...request }).length > largestMessage) return { status: "too-large" };
    return new Promise((resolve) => {
      page.questions.set(id, resolve);
      say(page, { type: "request", id, ...request });
      setTimeout(resolve, patience.answer, { status: "no-answer" }).unref();
    });
  }

  return {
    port,
    connect,
    ask,
    close: () => {
      for (const { socket } of pages) socket.terminate();
      server.close();
      server.closeAllConnections();
    },
  };
}

async function listen(server: Server, among: readonly number[]): Promise<number | undefined> {
  for (const port of among) {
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
