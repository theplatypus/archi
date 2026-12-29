// The way from the chat to its helper, a program on this computer that starts the agent. See contracts/chat.md of the chat.
import { z } from "zod";
import { type ChatPageMessage, chatPorts, fromHelper, readChatMessage } from "../bridge/chat";
import { otherVersion, version } from "../bridge/messages";
import { isProof, makeNonce, prove } from "../bridge/proof";
import type { ChatLink } from "./chat";
import { isKeptOut } from "./link";

/** Milliseconds between two looks at the ports. */
const LOOK_EVERY = 500;
/** Milliseconds for the helper to start, and at most while the browser asks the user whether Archi may reach this computer. */
const PATIENCE = { start: 10_000, question: 60_000 };

/** Belongs to the helper. It has no other form: any website can open it. */
const START = "archi-chat:start";

/** What makes this browser known to the helper. In the storage of the browser, never in a project. */
const KEPT = "archi-chat";
const kept = z.strictObject({ pairing: z.string(), key: z.string() });
type Kept = z.infer<typeof kept>;
/** There once the user has read that the chat uses their plan at the AI service. */
const KNOWS_USE = "archi-chat-use";

/** Without the characters that look alike. */
const SIGNS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const makeSign = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => SIGNS[byte % SIGNS.length]).join("");

export const browserChatLink: ChatLink = {
  open(code, on) {
    const started = Date.now();
    const stop = new AbortController();
    /** The open connections, by port. */
    const sockets = new Map<number, WebSocket>();
    /** Ports that haven't answered yet. */
    const knocking = new Set<number>();
    /** Ports of programs that turned out not to be the helper. Browsers wait longer after each failed WebSocket, so there is only one. */
    const others = new Set<number>();
    /** The one that belongs to the helper. */
    let helper: WebSocket | undefined;
    let isPairing = false;
    let isServed = false;
    let hasStarted = false;
    /** Ports where something answered at the last look. The helper would have made itself known since. */
    let strangers: readonly boolean[] = [];

    function finish(tell?: () => void): void {
      if (stop.signal.aborted) return;
      stop.abort();
      clearInterval(timer);
      for (const socket of sockets.values()) socket.close();
      sockets.clear();
      tell?.();
    }

    const say = (message: ChatPageMessage, socket = helper) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    };

    /** Tells whether something listens. */
    async function knock(port: number): Promise<boolean> {
      if (sockets.has(port)) return true;
      if (knocking.has(port)) return false;
      knocking.add(port);
      try {
        // Says nothing and learns nothing. A failed WebSocket would make browsers wait longer each time.
        await fetch(`http://127.0.0.1:${port}/`, { mode: "no-cors", cache: "no-store", credentials: "omit", signal: stop.signal });
        if (!stop.signal.aborted && !helper && !others.has(port)) enter(port);
        return true;
      } catch {
        others.delete(port);
        return false;
      } finally {
        knocking.delete(port);
      }
    }

    function enter(port: number): void {
      const socket = new WebSocket(`ws://127.0.0.1:${port}/`);
      sockets.set(port, socket);
      const nonce = makeNonce();
      const known = remember();
      socket.addEventListener("open", () => say({ type: "hello", version, nonce, ...(known && { pairing: known.pairing }) }, socket));
      // One message after the other, because checking a proof takes a moment.
      let last = Promise.resolve();
      socket.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
        const text = typeof data === "string" ? data : "";
        last = last.then(() => (sockets.get(port) === socket ? hear(socket, port, nonce, known, text) : undefined));
      });
      // After what it has said last.
      socket.addEventListener("close", () => void last.then(() => leave(socket, port)));
    }

    function leave(socket: WebSocket, port: number): void {
      if (sockets.get(port) !== socket) return;
      sockets.delete(port);
      others.add(port);
      socket.close();
      if (socket === helper) finish(isPairing ? on.refused : on.ended);
    }

    async function hear(socket: WebSocket, port: number, pageNonce: string, known: Kept | undefined, text: string): Promise<void> {
      if (!helper && otherVersion(text) !== undefined) return finish(() => on.missing("other-version"));
      const message = readChatMessage(fromHelper, text, isServed);
      if (!message || (helper && socket !== helper)) return leave(socket, port);
      if (message.type === "hello") {
        if (helper) return leave(socket, port);
        if ("unknown" in message) {
          stopLooking(socket);
          isPairing = true;
          const sign = makeSign();
          on.pairing(sign);
          return say({ type: "pair", sign });
        }
        const facts = { program: "archi-chat", code: known?.key ?? "", pageNonce, toolsNonce: message.nonce, port } as const;
        const isRight = known !== undefined && (await isProof(message.proof, { ...facts, role: "tools" }));
        const proof = isRight ? await prove({ ...facts, role: "page" }) : "";
        if (stop.signal.aborted || helper) return;
        // Another program that pretends to be the helper.
        if (!isRight) return leave(socket, port);
        stopLooking(socket);
        say({ type: "proof", proof });
        return begin();
      }
      if (message.type === "paired") {
        if (!isPairing) return leave(socket, port);
        isPairing = false;
        keep({ pairing: message.pairing, key: message.key });
        on.pairing(undefined);
        return begin();
      }
      if (!isServed) return leave(socket, port);
      if (message.type === "missing") {
        const { what } = message;
        if (what === "sign-in") on.missing(what);
        else finish(() => on.missing(what));
      } else if (message.type === "ended") finish(on.ended);
      else on.said(message);
    }

    function begin(): void {
      isServed = true;
      say({ type: "start", code });
    }

    /** This is the helper. The others aren't needed any more. */
    function stopLooking(socket: WebSocket): void {
      helper = socket;
      clearInterval(timer);
      for (const [port, other] of sockets) if (other !== socket) leave(other, port);
    }

    async function lookAround(): Promise<void> {
      const answers = await Promise.all(chatPorts.map(knock));
      if (stop.signal.aborted || helper) return;
      const isNew = answers.some((hasAnswered, index) => hasAnswered && !strangers[index]);
      strangers = answers;
      if (!isNew && !hasStarted) {
        hasStarted = true;
        startHelper();
      }
    }

    /** Whether it has taken too long. The browser may still be asking the user, and then nothing answers. */
    async function giveUp(): Promise<void> {
      const patience = knocking.size > 0 ? PATIENCE.question : PATIENCE.start;
      if (Date.now() - started < patience) return;
      const isBlocked = await isKeptOut();
      if (!helper) finish(() => on.missing(isBlocked ? "blocked" : "helper"));
    }

    const timer = setInterval(() => {
      // First, because every look knocks again.
      void giveUp();
      void lookAround();
    }, LOOK_EVERY);
    void lookAround();

    return {
      signIn: () => say({ type: "sign-in" }),
      prompt: (prompt) => say({ type: "prompt", ...prompt }),
      stop: () => say({ type: "stop" }),
      close: () => finish(),
    };
  },
  knowsUse() {
    try {
      return localStorage.getItem(KNOWS_USE) !== null;
    } catch {
      return false;
    }
  },
  noteUse() {
    try {
      localStorage.setItem(KNOWS_USE, "read");
    } catch {
      // Told again after the next sign-in.
    }
  },
};

/** The browser asks the user whether to open the program. In a frame of its own, so that it doesn't ask about unsaved changes too. */
function startHelper(): void {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  document.body.append(frame);
  frame.src = START;
  setTimeout(() => frame.remove(), PATIENCE.question);
}

function remember(): Kept | undefined {
  try {
    return kept.safeParse(JSON.parse(localStorage.getItem(KEPT) ?? "")).data;
  } catch {
    // Nothing there, or no storage in this browser. The user is then asked again.
    return undefined;
  }
}

function keep(what: Kept): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify(what));
  } catch {
    // Works for this chat only.
  }
}
