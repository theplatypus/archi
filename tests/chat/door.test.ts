// "The door" and "Proof and pairing" of contracts/chat.md of the chat.
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import WebSocket from "ws";
import type { ChatPageMessage } from "../../src/bridge/chat";
import { version } from "../../src/bridge/messages";
import { makeNonce, prove } from "../../src/bridge/proof";
import { type ChatDoor, type DoorSettings, PATIENCE, type Visitor, openChatDoor } from "../../src/chat/door";
import { pairingsIn } from "../../src/chat/pairings";
import { TestChatPage } from "./test-chat-page";

/** Of these tests only, so that a helper that runs on this computer doesn't come in. */
const testPorts = Array.from({ length: 5 }, (_, index) => 47_220 + index);

const closing: (() => void)[] = [];
afterEach(() => closing.splice(0).forEach((close) => close()));
const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

async function open(settings: Partial<DoorSettings> = {}) {
  const folder = mkdtempSync(join(tmpdir(), "archi-door-"));
  closing.push(() => rmSync(folder, { recursive: true }));
  const file = join(folder, "private", "pairings.json");
  const pairings = pairingsIn(file);
  const asked: string[] = [];
  const served: Visitor[] = [];
  const heard: ChatPageMessage[] = [];
  let ended = 0;
  const door = await openChatDoor({
    pairings,
    ask: (sign) => {
      asked.push(sign);
      return Promise.resolve(true);
    },
    serve: (visitor) => {
      served.push(visitor);
      return { hear: (request) => void heard.push(request), end: () => ended++ };
    },
    among: testPorts,
    ...settings,
  });
  if (!door || door === "running") throw new Error("Another helper is there");
  closing.push(door.close);
  const known = () => {
    const { id, key } = pairings.add();
    return { pairing: id, key };
  };
  return { ...door, file, pairings, asked, served, heard, known, ended: () => ended };
}

/** How a page from somewhere is answered: its status when it isn't let in. */
function knockAs(door: ChatDoor, headers: { origin?: string; host?: string }) {
  return new Promise<number | "in">((resolve) => {
    const { origin, host } = headers;
    const socket = new WebSocket(`ws://127.0.0.1:${door.port}`, { ...(origin !== undefined && { origin }), ...(host !== undefined && { headers: { host } }) });
    socket.on("open", () => {
      socket.terminate();
      resolve("in");
    });
    socket.on("unexpected-response", (_request, response) => resolve(response.statusCode ?? 0));
    socket.on("error", () => {});
  });
}

describe("the door", () => {
  test("says nothing to a web request", async () => {
    const { port } = await open();
    const response = await fetch(`http://127.0.0.1:${port}/anything`);
    expect([response.status, await response.text()]).toEqual([204, ""]);
    // Browsers keep it from the page without these.
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("lets Archi from disk and in development in, and no website", async () => {
    const door = await open();
    for (const origin of ["null", "http://localhost:5173", "http://localhost"]) expect(await knockAs(door, { origin })).toBe("in");
    for (const origin of ["https://example.com", "http://localhost.example.com", "http://127.0.0.1:5173", "https://localhost"]) expect(await knockAs(door, { origin })).toBe(403);
    expect(await knockAs(door, {})).toBe(403);
    expect(await knockAs(door, { origin: "null", host: `archi.example.com:${door.port}` })).toBe(403);
  });

  test("has room for five pages", async () => {
    const door = await open();
    const pages = await Promise.all(Array.from({ length: 5 }, () => TestChatPage.enter(door.port)));
    expect(await knockAs(door, { origin: "null" })).toBe(503);
    pages[0]?.leave();
    await expect.poll(() => knockAs(door, { origin: "null" })).toBe("in");
  });

  test("closes a page that doesn't prove itself in time", async () => {
    const door = await open({ patience: { ...PATIENCE, proof: 100 } });
    const page = await TestChatPage.enter(door.port);
    expect(await page.next()).toBe("closed");
  });

  test("a second helper finds the first one, and other programs are passed by", async () => {
    const other = createServer((_request, response) => response.end("Hello"));
    await new Promise<void>((resolve) => other.listen(testPorts[0], "127.0.0.1", resolve));
    closing.push(() => other.close());
    const door = await open();
    expect(door.port).toBe(testPorts[1]);
    const settings = { pairings: door.pairings, ask: () => Promise.resolve(true), serve: () => ({ hear() {}, end() {} }), among: testPorts };
    expect(await openChatDoor(settings)).toBe("running");
  });

  test("counts the pages, so that the helper knows when it is alone", async () => {
    const counts: number[] = [];
    const door = await open({ counted: (pages) => void counts.push(pages) });
    const page = await TestChatPage.enter(door.port);
    page.leave();
    await expect.poll(() => counts).toEqual([1, 0]);
  });
});

describe("the proof", () => {
  test("a page with a pairing is served, and heard from then on", async () => {
    const door = await open();
    const page = await TestChatPage.known(door.port, door.known());
    await expect.poll(() => door.served.length).toBe(1);
    expect(door.asked).toEqual([]);
    page.send({ type: "start", code: "K7QF-2M9X-PD4R" });
    door.served[0]?.say({ type: "text", text: "Hello" });
    expect(await page.next()).toEqual({ type: "text", text: "Hello" });
    expect(door.heard).toEqual([{ type: "start", code: "K7QF-2M9X-PD4R" }]);
    page.leave();
    await expect.poll(door.ended).toBe(1);
  });

  test("a wrong proof, or one from another connection, isn't served", async () => {
    const door = await open();
    const { pairing, key } = door.known();
    const wrong = await TestChatPage.enter(door.port);
    wrong.send({ type: "hello", version, nonce: wrong.nonce, pairing });
    await wrong.next();
    wrong.send({ type: "proof", proof: "ab".repeat(32) });
    expect(await wrong.next()).toBe("closed");

    const first = await TestChatPage.enter(door.port);
    first.send({ type: "hello", version, nonce: first.nonce, pairing });
    const hello = await first.next();
    if (hello === "closed" || hello.type !== "hello") throw new Error("No hello");
    const proof = await prove({ ...first.facts(hello, key), role: "page" });
    const second = await TestChatPage.enter(door.port);
    second.send({ type: "hello", version, nonce: first.nonce, pairing });
    await second.next();
    second.send({ type: "proof", proof });
    expect(await second.next()).toBe("closed");
    // The helper's own proof doesn't work as the page's.
    first.send({ type: "proof", proof: "proof" in hello ? hello.proof : "" });
    expect(await first.next()).toBe("closed");
    expect(door.served).toEqual([]);
  });

  test("a page that knows the helper notices another one", async () => {
    const door = await open();
    const { pairing } = door.known();
    const page = await TestChatPage.enter(door.port);
    page.send({ type: "hello", version, nonce: page.nonce, pairing });
    expect(await page.prove("ab".repeat(32))).toBe(false);
  });

  test("nothing is done before the proof", async () => {
    const door = await open();
    const early: ChatPageMessage[] = [{ type: "start", code: "K7QF-2M9X-PD4R" }, { type: "prompt", text: "Hello", files: [] }, { type: "sign-in" }, { type: "stop" }, { type: "pair", sign: "K7QF" }, { type: "proof", proof: "ab".repeat(32) }];
    for (const message of early) {
      const page = await TestChatPage.enter(door.port);
      page.send(message);
      expect(await page.next(), message.type).toBe("closed");
    }
    expect([door.served, door.asked]).toEqual([[], []]);
  });

  test("nonsense, a second hello and a long message close the connection", async () => {
    const door = await open();
    for (const text of ["hello", "{}", JSON.stringify({ type: "hello", version, nonce: "short" }), "x".repeat(10_001)]) {
      const page = await TestChatPage.enter(door.port);
      page.sendText(text);
      expect(await page.next()).toBe("closed");
    }
    const page = await TestChatPage.enter(door.port);
    page.send({ type: "hello", version, nonce: page.nonce });
    await page.next();
    page.send({ type: "hello", version, nonce: page.nonce });
    expect(await page.next()).toBe("closed");
  });

  test("a page of another version learns only that", async () => {
    const door = await open();
    const page = await TestChatPage.enter(door.port);
    page.send({ type: "hello", version: "99.0.0", nonce: page.nonce });
    await expect.poll(() => page.isClosed).toBe(true);
    expect(page.heard).toEqual([JSON.stringify({ type: "hello", version })]);
  });
});

describe("pairing", () => {
  test("the user is asked with the sign of the page, and the page is known afterwards", async () => {
    const door = await open();
    const page = await TestChatPage.unknown(door.port, "M4XR");
    const paired = await page.next();
    expect(paired).toEqual({ type: "paired", pairing: expect.any(String), key: expect.any(String) });
    expect(door.asked).toEqual(["M4XR"]);
    expect(door.served.length).toBe(1);
    if (paired === "closed" || paired.type !== "paired") throw new Error("Not paired");
    await TestChatPage.known(door.port, paired);
    await expect.poll(() => door.served.length).toBe(2);
    expect(door.asked.length).toBe(1);
  });

  test("a pairing that the helper has forgotten is asked again", async () => {
    const door = await open();
    const page = await TestChatPage.enter(door.port);
    page.send({ type: "hello", version, nonce: page.nonce, pairing: makeNonce() });
    expect(await page.next()).toMatchObject({ type: "hello", unknown: true });
  });

  test("after a refusal the page is closed, and no other window opens for a while", async () => {
    const asked: string[] = [];
    const ask = (sign: string) => {
      asked.push(sign);
      return Promise.resolve(false);
    };
    const door = await open({ ask, patience: { ...PATIENCE, refused: 300 } });
    expect(await (await TestChatPage.unknown(door.port)).next()).toBe("closed");
    expect(await (await TestChatPage.unknown(door.port)).next()).toBe("closed");
    expect(asked.length).toBe(1);
    await pause(320);
    await (await TestChatPage.unknown(door.port)).next();
    expect(asked.length).toBe(2);
    expect(door.served).toEqual([]);
  });

  test("only one window is open, and it closes when its page leaves", async () => {
    const signals: AbortSignal[] = [];
    const ask = (_sign: string, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<boolean>((resolve) => signal.addEventListener("abort", () => resolve(true)));
    };
    const door = await open({ ask });
    const first = await TestChatPage.unknown(door.port);
    await expect.poll(() => signals.length).toBe(1);
    expect(await (await TestChatPage.unknown(door.port)).next()).toBe("closed");
    first.leave();
    await expect.poll(() => signals[0]?.aborted).toBe(true);
    // A website that comes and goes can't open one window after the other.
    expect(await (await TestChatPage.unknown(door.port)).next()).toBe("closed");
    expect(signals.length).toBe(1);
    expect(door.served).toEqual([]);
  });

  test("a page that talks while the user is asked is closed", async () => {
    const door = await open({ ask: () => new Promise(() => {}) });
    const page = await TestChatPage.unknown(door.port);
    page.send({ type: "pair", sign: "K7QF" });
    expect(await page.next()).toBe("closed");
  });

  test("the user has only so much time", async () => {
    const door = await open({ ask: () => new Promise(() => {}), patience: { ...PATIENCE, answer: 100 } });
    expect(await (await TestChatPage.unknown(door.port)).next()).toBe("closed");
  });

  test("keeps the last twenty, in a file that only the user can read", async () => {
    const { pairings, file } = await open();
    const all = Array.from({ length: 21 }, () => pairings.add());
    expect(pairings.find(all[0]?.id ?? "")).toBeUndefined();
    expect(all.slice(1).every(({ id, key }) => pairings.find(id)?.key === key)).toBe(true);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(statSync(join(file, "..")).mode & 0o777).toBe(0o700);
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(20);
  });
});
