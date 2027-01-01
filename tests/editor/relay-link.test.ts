// The page's way to the relay, with the real rules of a connection at the other end, and an internet that the test cuts.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type RelayMessage, number, placeOf } from "../../src/bridge/relay";
import { readCode } from "../../src/bridge/proof";
import { Session, call } from "../../src/core";
import { relayLink } from "../../src/editor/relay-link";
import { Editor } from "../../src/editor/store";
import type { Line } from "../../src/relay/room";
import { PretendRelay } from "../relay/pretend-page";
import { OneFloor } from "../core/build";

/** The hashes don't follow the pretended clock. Each round waits for one of its own, so that a slow computer has done the others by then. */
async function settle() {
  for (let round = 0; round < 40; round++) {
    await crypto.subtle.digest("SHA-256", new Uint8Array(1));
    await new Promise((resolve) => setImmediate(resolve));
  }
}
async function pass(milliseconds: number) {
  await settle();
  await vi.advanceTimersByTimeAsync(milliseconds);
  await settle();
}

class Internet {
  relay = new PretendRelay();
  /** When the page has tried to connect, in milliseconds. */
  readonly tried: number[] = [];
  readonly places: string[] = [];
  readonly said: string[] = [];
  /** "silent" lets nothing through and doesn't say so. */
  state: "up" | "down" | "silent" = "up";
  answers: RelayMessage | undefined;
  #sockets = new Set<PretendSocket>();

  open = (place: string): WebSocket => {
    this.tried.push(Date.now());
    this.places.push(place);
    const socket = new PretendSocket(this);
    this.#sockets.add(socket);
    return socket as unknown as WebSocket;
  };

  cut(state: "down" | "silent" = "down"): void {
    this.state = state;
    if (state === "silent") return;
    for (const socket of this.#sockets) socket.lose();
  }
  restore(): void {
    this.state = "up";
  }
  forget(socket: PretendSocket): void {
    this.#sockets.delete(socket);
  }
}

class PretendSocket extends EventTarget implements Line {
  readyState: number = WebSocket.CONNECTING;
  readonly #internet: Internet;

  constructor(internet: Internet) {
    super();
    this.#internet = internet;
    setImmediate(() => {
      if (internet.state === "down") return this.lose();
      if (internet.state === "silent") return;
      this.readyState = WebSocket.OPEN;
      this.dispatchEvent(new Event("open"));
    });
  }

  send(text: string): void {
    const internet = this.#internet;
    if (internet.state !== "up") return;
    if (text === "ping") return void setImmediate(() => this.#deliver("pong"));
    internet.said.push(text);
    if (internet.answers) {
      this.say(internet.answers);
      this.hangUp();
    } else void internet.relay.room.hear(this, text);
  }
  close(): void {
    if (this.readyState === WebSocket.CLOSED) return;
    this.readyState = WebSocket.CLOSED;
    this.#internet.forget(this);
    if (this.#internet.state === "up") void this.#internet.relay.room.lost(this);
  }

  readonly say = (message: RelayMessage): void => this.#deliver(JSON.stringify(message));
  readonly hangUp = (): void => {
    setImmediate(() => this.lose());
  };
  lose(): void {
    if (this.readyState === WebSocket.CLOSED) return;
    this.readyState = WebSocket.CLOSED;
    this.#internet.forget(this);
    void this.#internet.relay.room.lost(this);
    this.dispatchEvent(new Event("close"));
  }
  #deliver(data: string): void {
    if (this.#internet.state === "up" && this.readyState === WebSocket.OPEN) this.dispatchEvent(new MessageEvent("message", { data }));
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"], now: 1_000_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

async function start(session?: Session) {
  const internet = new Internet();
  const editor = new Editor(session, undefined, undefined, relayLink(internet.open));
  const connection = () => editor.getState().assistant;
  editor.openAssistant();
  editor.connectApp();
  await settle();
  return { internet, editor, connection };
}

async function connected(session?: Session) {
  const all = await start(session);
  const outcome = all.internet.relay.room.connect("Claude");
  await settle();
  all.editor.assistant.approve();
  const answer = await outcome;
  if (answer.status !== "connected") throw new Error(answer.status);
  const ask = (request: Parameters<PretendRelay["room"]["ask"]>[1]) => all.internet.relay.room.ask(answer.key, request);
  const version = () => `${all.editor.session.id}.${all.editor.session.revision}`;
  const rename = (name: string, seen = version()) => ask({ action: "change", version: seen, commands: [call("name-room", { x: 5_000, y: 4_000, name })] });
  return { ...all, ask, rename, version };
}

describe("connecting", () => {
  test("nothing is opened before the user asks for a code", async () => {
    const internet = new Internet();
    const editor = new Editor(undefined, undefined, undefined, relayLink(internet.open));
    editor.openAssistant();
    await pass(60_000);
    expect(internet.tried).toEqual([]);
    editor.connectApp();
    await settle();
    expect(internet.tried).toHaveLength(1);
  });

  test("the relay learns the place, and never the code", async () => {
    const { internet, connection } = await start();
    const state = connection();
    if (state.state !== "code") throw new Error("There is no code");
    const code = readCode(state.code) ?? "";
    expect(internet.places).toEqual([await placeOf(code)]);
    expect(internet.said).toEqual([JSON.stringify({ type: "hello", number })]);
    expect([...internet.said, ...internet.places].join()).not.toContain(code);
  });

  test("the user approves, and the assistant reads and changes the plan", async () => {
    const { connection, ask, rename, editor } = await connected();
    expect(connection()).toEqual({ state: "on", name: "Claude", permission: "change" });
    expect(await ask({ action: "read" })).toMatchObject({ status: "read", mayChange: true });
    expect(await rename("Kitchen")).toMatchObject({ status: "changed" });
    editor.assistant.setPermission("look");
    expect(await rename("Bathroom")).toEqual({ status: "look-only" });
    expect(await ask({ action: "read" })).toMatchObject({ mayChange: false });
  });

  test.each(["refuse", "disconnect"] as const)("the assistant learns when the user says %s", async (what) => {
    const { internet, editor, connection } = await start();
    const outcome = internet.relay.room.connect("Claude");
    await settle();
    if (what === "disconnect") editor.assistant.approve();
    await settle();
    editor.assistant[what]();
    expect(await outcome).toMatchObject({ status: what === "refuse" ? "refused" : "connected" });
    await settle();
    expect(connection()).toEqual({ state: "off" });
    expect(internet.relay.kept).toBeUndefined();
    await pass(200_000);
    expect(internet.tried).toHaveLength(1);
  });

  test("closing the panel ends the code", async () => {
    const { internet, editor } = await start();
    editor.toggleAssistant();
    await settle();
    expect(internet.relay.kept).toBeUndefined();
  });
});

test("the code isn't there before the relay knows its place", async () => {
  const internet = new Internet();
  internet.cut("silent");
  const editor = new Editor(undefined, undefined, undefined, relayLink(internet.open));
  editor.openAssistant();
  editor.connectApp();
  await settle();
  expect(editor.getState().assistant).toMatchObject({ state: "code", isOpening: true });
  const { connection } = await start();
  expect(connection()).toMatchObject({ state: "code", isOpening: false });
});

describe("trouble", () => {
  test("without the internet, the panel says so at once, and the user can try again", async () => {
    const internet = new Internet();
    internet.cut();
    const editor = new Editor(undefined, undefined, undefined, relayLink(internet.open));
    editor.openAssistant();
    editor.connectApp();
    await settle();
    expect(editor.getState().assistant).toEqual({ state: "trouble", trouble: "unreachable" });
    await pass(300_000);
    expect(internet.tried).toHaveLength(1);
    internet.restore();
    editor.connectApp();
    await settle();
    expect(editor.getState().assistant.state).toBe("code");
    editor.toggleAssistant();
    expect(editor.getState().assistant).toEqual({ state: "off" });
  });

  test("a relay that says nothing is given up after 10 seconds", async () => {
    const internet = new Internet();
    internet.cut("silent");
    const editor = new Editor(undefined, undefined, undefined, relayLink(internet.open));
    editor.openAssistant();
    editor.connectApp();
    await pass(9_900);
    expect(editor.getState().assistant.state).toBe("code");
    await pass(200);
    expect(editor.getState().assistant).toEqual({ state: "trouble", trouble: "unreachable" });
  });

  test.each([
    ["full", "full"],
    ["too-many", "too-many"],
    ["other-number", "old-page"],
    ["wrong", "unreachable"],
  ] as const)("the relay says %s", async (reason, trouble) => {
    const internet = new Internet();
    internet.answers = { type: "bye", reason };
    const editor = new Editor(undefined, undefined, undefined, relayLink(internet.open));
    editor.openAssistant();
    editor.connectApp();
    await settle();
    expect(editor.getState()).toMatchObject({ panel: "assistant", assistant: { state: "trouble", trouble } });
    await pass(300_000);
    expect(internet.tried).toHaveLength(1);
  });

  test("a code that nobody uses ends after 10 minutes", async () => {
    const { internet, connection } = await start();
    await pass(600_000);
    internet.relay.room.tick();
    await settle();
    expect(connection()).toEqual({ state: "trouble", trouble: "expired" });
  });

  test("anything the page doesn't know ends it", async () => {
    const { internet, connection } = await connected();
    internet.relay.room.ask = () => Promise.reject(new Error("Unused"));
    internet.answers = { type: "explode" } as unknown as RelayMessage;
    internet.cut();
    internet.restore();
    await pass(1);
    expect(connection()).toEqual({ state: "trouble", trouble: "ended" });
  });
});

test("closing the panel forgets what went wrong", async () => {
  const internet = new Internet();
  internet.cut();
  const editor = new Editor(undefined, undefined, undefined, relayLink(internet.open));
  editor.openAssistant();
  editor.connectApp();
  await settle();
  editor.toggleAssistant();
  expect(editor.getState()).toMatchObject({ panel: undefined, assistant: { state: "off" } });
});

describe("a lost way", () => {
  test("comes back at once, to the same connection and with the same key", async () => {
    const { internet, connection, rename, editor } = await connected();
    editor.assistant.setPermission("look");
    internet.cut();
    expect(connection()).toEqual({ state: "on", name: "Claude", permission: "look", isInterrupted: true });
    expect(editor.getState().news?.message).toBe("Connection to Claude lost. Archi is trying again");
    editor.assistant.setPermission("change");
    internet.restore();
    await pass(0);
    expect(connection()).toEqual({ state: "on", name: "Claude", permission: "change", isInterrupted: false });
    expect(editor.getState().news?.message).toBe("Claude is connected again");
    // The relay has learned what the user allowed meanwhile.
    expect(internet.relay.kept).toMatchObject({ state: "on", permission: "change" });
    expect(await rename("Kitchen")).toMatchObject({ status: "changed" });
  });

  test("is tried after 0, 1, 2, 4 and 8 seconds, then every 10, for 2 minutes", async () => {
    const { internet, connection, editor } = await connected();
    await pass(15_000);
    editor.toggleAssistant();
    expect(connection().state).toBe("on");
    internet.tried.length = 0;
    const from = Date.now();
    internet.cut();
    for (let second = 0; second < 119; second++) await pass(1_000);
    const after = internet.tried.map((time) => (time - from) / 1_000);
    expect(after).toEqual([0, 1, 3, 7, 15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115]);
    await pass(300_000);
    expect(internet.tried).toHaveLength(after.length);
    // Also said when the panel was closed.
    expect(editor.getState()).toMatchObject({ panel: "assistant", assistant: { state: "trouble", trouble: "ended" }, news: undefined });
  });

  test("a way that breaks again and again isn't tried faster and faster", async () => {
    const { internet } = await connected();
    internet.tried.length = 0;
    const from = Date.now();
    for (let second = 0; second < 40; second++) {
      internet.cut();
      internet.restore();
      await pass(1_000);
    }
    expect(internet.tried.length).toBeLessThan(10);
    expect(Date.now() - from).toBe(40_000);
  });

  test("is noticed by the sign of life when nothing says so", async () => {
    const { internet, connection } = await connected();
    internet.cut("silent");
    await pass(30_000);
    expect(connection()).not.toHaveProperty("isInterrupted", true);
    await pass(10_000);
    expect(connection()).toMatchObject({ isInterrupted: true });
    internet.restore();
    await pass(12_000);
    expect(connection()).toMatchObject({ state: "on", isInterrupted: false });
  });

  test("the relay has lost its memory: the same connection goes on", async () => {
    const { internet, connection, ask } = await connected();
    internet.relay.restart();
    internet.cut();
    internet.restore();
    await pass(0);
    expect(connection()).toMatchObject({ state: "on", isInterrupted: false });
    expect(await ask({ action: "read" })).toMatchObject({ status: "read" });
  });

  test("a page that slept for too long learns that it is over", async () => {
    const { internet, connection } = await connected();
    internet.cut();
    await settle();
    vi.setSystemTime(Date.now() + 300_000);
    internet.relay.room.tick();
    internet.restore();
    await pass(0);
    expect(connection()).toEqual({ state: "trouble", trouble: "ended" });
  });

  test("while the user is still asked, the question comes back only once, and can be answered meanwhile", async () => {
    const { internet, editor, connection } = await start();
    const outcome = internet.relay.room.connect("Claude");
    await settle();
    internet.cut();
    expect(connection()).toEqual({ state: "asking", name: "Claude", permission: "change", isInterrupted: true });
    editor.assistant.approve();
    internet.restore();
    await pass(0);
    expect(connection()).toMatchObject({ state: "on", name: "Claude" });
    expect(await outcome).toMatchObject({ status: "connected", permission: "change" });
  });

  test("before an assistant came, nothing is shown, and the code still works", async () => {
    const { internet, connection } = await start();
    const before = connection();
    internet.cut();
    internet.restore();
    await pass(0);
    expect(connection()).toBe(before);
    void internet.relay.room.connect("Claude");
    await settle();
    expect(connection().state).toBe("asking");
  });

  test("disconnecting while it is lost stops the tries", async () => {
    const { internet, editor, connection } = await connected();
    internet.cut();
    await pass(1_500);
    editor.assistant.disconnect();
    const { length } = internet.tried;
    await pass(300_000);
    expect(connection()).toEqual({ state: "off" });
    expect(internet.tried).toHaveLength(length);
  });
});

describe("answers", () => {
  test("a change whose answer is lost was made once, and isn't made again", async () => {
    const { internet, editor, rename, version } = await connected();
    const seen = version();
    // The answer gets lost, and not the request.
    const lost = rename("Kitchen", seen);
    await new Promise((resolve) => queueMicrotask(() => resolve(undefined)));
    internet.relay.room.hear = () => Promise.resolve();
    await settle();
    expect(editor.session.revision).toBeGreaterThan(Number(seen.split(".")[1]));
    const steps = editor.session.history.done.length;
    Reflect.deleteProperty(internet.relay.room, "hear");
    internet.cut();
    internet.restore();
    await pass(0);
    expect(await lost).toEqual({ status: "no-answer" });
    // An assistant that sends it again, without reading first.
    expect(await rename("Kitchen", seen)).toEqual({ status: "outdated" });
    expect(editor.session.history.done).toHaveLength(steps);
  });

  test("a home that is too large is explained to the assistant and to the user", async () => {
    const session = new OneFloor();
    const { ask, editor, connection } = await connected(session);
    vi.spyOn(session, "run").mockReturnValue({ status: "accepted", home: session.home, plan: session.plan, results: [{ created: [], removed: [], data: { walls: "x".repeat(1_100_000) } }] } as unknown as ReturnType<OneFloor["run"]>);
    expect(await ask({ action: "read" })).toMatchObject({ status: "refused", refusal: { code: "too-large" } });
    expect(editor.getState().news?.message).toBe("This home is too large to be sent to an assistant");
    expect(connection().state).toBe("on");
  });
});
