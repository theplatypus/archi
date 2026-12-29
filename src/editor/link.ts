// The way from Archi to the tools that an assistant has started on this computer. See contracts/bridge.md.
import { type ByeReason, type PageMessage, type Request, fromTools, otherVersion, ports, readMessage, version } from "../bridge/messages";
import { isProof, makeNonce, prove, readCode } from "../bridge/proof";

/** Milliseconds between two looks at the ports. */
const LOOK_EVERY = 1_000;

/** Why there is no way to an assistant, or no more. */
export type Trouble =
  /** The relay can't be reached. */
  | "unreachable"
  /** The relay has done what it can for today. */
  | "full"
  /** This visitor has opened too many ways in the last minute. */
  | "too-many"
  /** The relay is newer than the page. */
  | "old-page"
  /** Nobody has used the code in time. */
  | "expired"
  /** An assistant was there. The way was lost for too long. */
  | "ended";

/** What comes from the tools. Nothing here is allowed yet: assistant.ts decides. */
export interface LinkEvents {
  /** An assistant has proved that it knows the code. */
  readonly proved: (name: string) => void;
  /** Tools of another version of Archi are there. */
  readonly otherVersion: (version: string) => void;
  /** Whether the browser keeps Archi from reaching this computer, so that no tools can be found. */
  readonly blocked: (isBlocked: boolean) => void;
  readonly request: (request: Request) => void;
  /** The tools that had proved themselves are gone, or left. */
  readonly gone: () => void;
  /** Only through the relay: whether the code can't be used yet, because nobody waits there. */
  readonly opening?: (isOpening: boolean) => void;
  /** Only through the relay: the way is lost for a moment, or there again. */
  readonly interrupted?: (isInterrupted: boolean) => void;
  /** Only through the relay: it is over. */
  readonly failed?: (trouble: Trouble) => void;
  /** Only through the relay: what the assistant wanted to know was too large to be sent. */
  readonly tooLarge?: () => void;
}

export interface Line {
  /** Speaks to the tools that have proved themselves. */
  readonly send: (message: PageMessage) => void;
  /** Says goodbye to them, or stops looking. */
  readonly close: (reason: ByeReason) => void;
}

/** Replaced by a fake one in tests. */
export interface Link {
  /** Looks for tools that know the code, until closed. */
  readonly look: (code: string, on: LinkEvents) => Line;
}

/** Finds nobody, for a page without a way to assistants. */
export const noLink: Link = { look: () => ({ send: () => undefined, close: () => undefined }) };

/** Knocks on every port of this computer that the tools may use, and enters where something answers. */
export const browserLink: Link = {
  look(shownCode, on) {
    const code = readCode(shownCode) ?? "";
    const stop = new AbortController();
    /** The open connections, by port. */
    const sockets = new Map<number, WebSocket>();
    /** Ports that haven't answered yet. */
    const knocking = new Set<number>();
    let proved: WebSocket | undefined;
    let isOver = false;

    /** Tells whether something listens. */
    async function knock(port: number): Promise<boolean> {
      if (sockets.has(port)) return true;
      if (knocking.has(port)) return false;
      knocking.add(port);
      try {
        // Says nothing and learns nothing: only whether something listens. A failed WebSocket would make browsers wait longer each time.
        await fetch(`http://127.0.0.1:${port}/`, { mode: "no-cors", cache: "no-store", credentials: "omit", signal: stop.signal });
        if (!stop.signal.aborted) enter(port);
        return true;
      } catch {
        return false;
      } finally {
        knocking.delete(port);
      }
    }

    function enter(port: number): void {
      const socket = new WebSocket(`ws://127.0.0.1:${port}/`);
      sockets.set(port, socket);
      const nonce = makeNonce();
      socket.addEventListener("open", () => say(socket, { type: "hello", version, nonce }));
      // One message after the other, because checking a proof takes a moment.
      let last = Promise.resolve();
      socket.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
        const text = typeof data === "string" ? data : "";
        last = last.then(() => (sockets.get(port) === socket ? hear(socket, port, nonce, text) : undefined));
      });
      socket.addEventListener("close", () => leave(socket, port));
    }

    async function hear(socket: WebSocket, port: number, pageNonce: string, text: string): Promise<void> {
      if (socket === proved) {
        const message = readMessage(fromTools, text);
        if (message?.type === "request") on.request(message);
        else leave(socket, port);
        return;
      }
      const other = otherVersion(text);
      if (other !== undefined) {
        leave(socket, port);
        on.otherVersion(other);
        return;
      }
      const message = readMessage(fromTools, text);
      if (message?.type !== "hello") return leave(socket, port);
      const facts = { code, pageNonce, toolsNonce: message.nonce, port };
      const isRight = await isProof(message.proof, { ...facts, role: "tools" });
      const proof = isRight ? await prove({ ...facts, role: "page" }) : "";
      // Closed, or other tools were faster.
      if (stop.signal.aborted || sockets.get(port) !== socket) return;
      if (!isRight) {
        say(socket, { type: "bye", reason: "wrong-code" });
        return leave(socket, port);
      }
      proved = socket;
      stopLooking();
      say(socket, { type: "proof", proof });
      on.proved(message.name);
    }

    function leave(socket: WebSocket, port: number): void {
      if (sockets.get(port) !== socket) return;
      sockets.delete(port);
      socket.close();
      if (socket !== proved || isOver) return;
      isOver = true;
      on.gone();
    }

    /** Leaves everyone but the tools that have proved themselves. */
    function stopLooking(): void {
      clearInterval(timer);
      stop.abort();
      for (const [port, socket] of sockets) if (socket !== proved) leave(socket, port);
    }

    async function lookAround(): Promise<void> {
      const answers = await Promise.all(ports.map(knock));
      // Some browsers say that it is blocked, and still let a page from disk through.
      const isBlocked = !answers.includes(true) && (await isKeptOut());
      if (!stop.signal.aborted) on.blocked(isBlocked);
    }
    const timer = setInterval(() => void lookAround(), LOOK_EVERY);
    void lookAround();

    return {
      send: (message) => {
        if (proved && !isOver) say(proved, message);
      },
      close: (reason) => {
        if (proved && !isOver) say(proved, { type: "bye", reason });
        isOver = true;
        stopLooking();
        proved?.close();
      },
    };
  },
};

/** The names that browsers have given to the permission to reach programs on this computer. */
const ACCESS = ["loopback-network", "local-network-access"];

/** Whether the user, or someone who manages the browser, has refused it. */
export async function isKeptOut(): Promise<boolean> {
  const states = ACCESS.map(async (name) => {
    try {
      return (await navigator.permissions.query({ name: name as PermissionName })).state;
    } catch {
      // This browser doesn't know it.
      return undefined;
    }
  });
  return (await Promise.all(states)).includes("denied");
}

function say(socket: WebSocket, message: PageMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}
