// The way from the page for the web to assistants, through Archi's relay. Nothing is sent before the user asks for a
// code. When the way is lost, the page comes back by itself. See specs/006-online-version/contracts/relay.md.
import { type PageMessage, type Result, largestMessage, readMessage } from "../bridge/messages";
import { readCode } from "../bridge/proof";
import { type OnlinePageMessage, type RelayByeReason, fromRelay, number, placeOf, signOfLife } from "../bridge/relay";
import type { Link, Trouble } from "./link";

/** Milliseconds before each try to come back, and the last one again and again. */
const TRIES = [0, 1_000, 2_000, 4_000, 8_000, 10_000];
/** The relay waits as long for a page that is away. */
const GIVES_UP_AFTER = 2 * 60_000;
const SIGN_EVERY = 30_000;
/** Milliseconds without an answer, to a try or to a sign of life, until the way counts as lost. */
const PATIENCE = 10_000;
/** A way that holds for less isn't a success: the tries then go on slowing down. */
const HOLDS_FOR = 10_000;

/** Tells apart why a try to connect came to nothing. The first two may pass by themselves. */
const TROUBLES: Partial<Record<RelayByeReason, Trouble>> = { full: "full", "too-many": "too-many", "other-number": "old-page" };

/** Opens the way to a place. Replaced in tests. */
type Open = (place: string) => WebSocket;

const openHere: Open = (place) => new WebSocket(`${location.origin.replace(/^http/, "ws")}/page/${place}`);

export const relayLink = (open: Open = openHere): Link => ({
  look(shownCode, on) {
    let socket: WebSocket | undefined;
    let isReady = false;
    let isOver = false;
    /** Lets the page come back to the same connection. */
    let pass: string | undefined;
    let isAsked = false;
    /** What the user allows, once they have. Said again after coming back, as it may have been lost. */
    let approval: Extract<PageMessage, { type: "approved" | "permission" }>["permission"] | undefined;
    let lostAt: number | undefined;
    let tries = 0;
    let readyAt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** Until the relay has to have said something. */
    let deadline: ReturnType<typeof setTimeout> | undefined;
    let place = "";

    const say = (message: OnlinePageMessage) => {
      if (isReady && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    };
    const expectSomething = () => {
      clearTimeout(deadline);
      deadline = setTimeout(lose, PATIENCE);
    };

    function enter(): void {
      const mine = open(place);
      socket = mine;
      expectSomething();
      mine.addEventListener("open", () => {
        if (mine === socket) mine.send(JSON.stringify({ type: "hello", number, ...(pass !== undefined && { pass }) } satisfies OnlinePageMessage));
      });
      mine.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
        if (mine === socket) hear(typeof data === "string" ? data : "");
      });
      mine.addEventListener("close", () => {
        if (mine === socket) lose();
      });
    }

    function hear(text: string): void {
      clearTimeout(deadline);
      if (text === signOfLife.answer) return;
      const message = readMessage(fromRelay, text);
      switch (message?.type) {
        case "ready":
          pass = message.pass ?? pass;
          isReady = true;
          readyAt = Date.now();
          on.opening?.(false);
          if (approval) say({ type: "approved", permission: approval });
          if (lostAt !== undefined) on.interrupted?.(false);
          lostAt = undefined;
          return;
        case "asking":
          if (!isAsked) on.proved(message.name);
          isAsked = true;
          return;
        case "request":
          return on.request(message);
        case "bye":
          // It passes by itself, and the connection may still be there then.
          if (message.reason === "too-many" && pass !== undefined) return lose();
          return fail(TROUBLES[message.reason] ?? (isAsked ? "ended" : message.reason === "too-late" ? "expired" : "unreachable"));
        case undefined:
          return fail(isAsked ? "ended" : "unreachable");
      }
    }

    /** The way is gone, or was never there. */
    function lose(): void {
      drop();
      if (isOver) return;
      // Without a pass, there is nothing to come back to.
      if (pass === undefined) return fail("unreachable");
      if (lostAt === undefined) {
        lostAt = Date.now();
        if (lostAt - readyAt >= HOLDS_FOR) tries = 0;
        on.interrupted?.(true);
      }
      const wait = TRIES[Math.min(tries++, TRIES.length - 1)] ?? 0;
      if (Date.now() + wait - lostAt >= GIVES_UP_AFTER) return fail(isAsked ? "ended" : "unreachable");
      retry = setTimeout(enter, wait);
    }

    function drop(): void {
      clearTimeout(deadline);
      clearTimeout(retry);
      const old = socket;
      socket = undefined;
      isReady = false;
      old?.close();
    }

    function stop(): void {
      isOver = true;
      drop();
      clearInterval(signs);
      globalThis.removeEventListener?.("offline", onOffline);
      globalThis.removeEventListener?.("online", onOnline);
    }

    function fail(trouble: Trouble): void {
      stop();
      on.failed?.(trouble);
    }

    const signs = setInterval(() => {
      if (!isReady || socket?.readyState !== WebSocket.OPEN) return;
      expectSomething();
      socket.send(signOfLife.ask);
    }, SIGN_EVERY);
    // The browser often knows before the next sign of life.
    const onOffline = () => {
      if (isReady) lose();
    };
    const onOnline = () => {
      if (lostAt === undefined || isReady) return;
      drop();
      enter();
    };
    globalThis.addEventListener?.("offline", onOffline);
    globalThis.addEventListener?.("online", onOnline);

    on.opening?.(true);
    void placeOf(readCode(shownCode) ?? "").then((found) => {
      place = found;
      if (!isOver) enter();
    });

    return {
      send(message) {
        if (message.type === "approved" || message.type === "permission") {
          approval = message.permission;
          say(message);
        }
        if (message.type !== "answer") return;
        const { id, result } = message;
        if (JSON.stringify(message).length <= largestMessage) return say({ type: "answer", id, result });
        // A change was made all the same. Without an answer, the assistant is told to read the plan again.
        if (result.status !== "read" && result.status !== "tried") return;
        on.tooLarge?.();
        say({ type: "answer", id, result: TOO_LARGE });
      },
      close(reason) {
        if (reason === "refused" || reason === "disconnected") say({ type: "bye", reason });
        stop();
      },
    };
  },
});

const TOO_LARGE: Result = {
  status: "refused",
  command: 0,
  name: "describe-plan",
  refusal: { code: "too-large", message: "This home is too large to be sent to an assistant. The user can only go on without one." },
};
