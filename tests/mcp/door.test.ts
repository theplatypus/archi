import { afterEach, describe, expect, test } from "vitest";
import WebSocket from "ws";
import type { Result } from "../../src/bridge/messages";
import { largestMessage, version } from "../../src/bridge/messages";
import { makeCode, makeNonce, prove } from "../../src/bridge/proof";
import { type Door, openDoor } from "../../src/mcp/door";
import { TestPage, testPorts } from "./test-page";

const closing: { close: () => void }[] = [];
afterEach(() => closing.splice(0).forEach((each) => each.close()));

/** The tools' side. They give up soon, so that tests don't last. */
async function open(patience = { find: 300, answer: 2_000 }): Promise<Door> {
  const door = await openDoor(patience, testPorts);
  if (!door) throw new Error("Every port is taken");
  closing.push(door);
  return door;
}

const code = makeCode();
const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));
const nothing: Result = { status: "nothing-to-undo" };

async function connected(door: Door, name = "Claude") {
  const page = await TestPage.enter(door.port);
  const outcome = door.connect(code, name);
  await page.prove(code);
  page.approve();
  expect(await outcome).toEqual({ status: "connected", permission: "change" });
  return page;
}

describe("connecting", () => {
  test("a page with the code is asked for its approval, and then answers", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    const outcome = door.connect(code, "Claude");
    expect(await page.prove(code)).toMatchObject({ name: "Claude" });
    page.approve("look");
    expect(await outcome).toEqual({ status: "connected", permission: "look" });
    const answer = door.ask({ action: "read" });
    expect(await page.answer(nothing)).toMatchObject({ type: "request", action: "read" });
    expect(await answer).toEqual(nothing);
  });

  test("a page that arrives while the tools wait is asked too", async () => {
    const door = await open({ find: 1_000, answer: 2_000 });
    const outcome = door.connect(code, "Claude");
    await pause();
    const page = await TestPage.withCode(door.port, code);
    await pause();
    page.approve();
    expect(await outcome).toMatchObject({ status: "connected" });
  });

  test("nothing is said to a page before a code is given", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    await pause(150);
    expect(page.heard).toEqual([]);
  });

  test("only the page with the code is connected, whatever comes first", async () => {
    const door = await open();
    const others = [await TestPage.withCode(door.port, makeCode()), await TestPage.withCode(door.port, makeCode())];
    const outcome = door.connect(code, "Claude");
    const page = await TestPage.withCode(door.port, code);
    await pause();
    for (const other of others) expect(other.isClosed).toBe(true);
    page.approve();
    expect(await outcome).toMatchObject({ status: "connected" });
  });

  test.each([
    ["no page", undefined, { status: "nobody" }],
    ["a page with another code", makeCode(), { status: "wrong-code" }],
  ])("%s is said so", async (_name, other, expected) => {
    const door = await open();
    if (other) await TestPage.withCode(door.port, other);
    expect(await door.connect(code, "Claude")).toEqual(expected);
  });

  test("a code is forgotten once nobody has shown it in time", async () => {
    const door = await open({ find: 100, answer: 200 });
    expect(await door.connect(code, "Claude")).toEqual({ status: "nobody" });
    const page = await TestPage.enter(door.port);
    await pause(150);
    expect(page.heard).toEqual([]);
  });

  test("what isn't a code is said so at once", async () => {
    const door = await open({ find: 60_000, answer: 60_000 });
    expect(await door.connect("482 913", "Claude")).toEqual({ status: "no-code" });
  });

  test("the user can refuse", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    const outcome = door.connect(code, "Claude");
    await page.prove(code);
    page.send({ type: "bye", reason: "refused" });
    page.close();
    expect(await outcome).toEqual({ status: "refused" });
    expect(await door.ask({ action: "read" })).toEqual({ status: "not-connected" });
  });

  test("closing the page instead of answering counts as refusing", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    const outcome = door.connect(code, "Claude");
    await page.prove(code);
    page.close();
    expect(await outcome).toEqual({ status: "refused" });
  });

  test("without an answer, the tools say so in time, and the user can still approve", async () => {
    const door = await open({ find: 200, answer: 400 });
    const page = await TestPage.enter(door.port);
    const outcome = door.connect(code, "Claude");
    await page.prove(code);
    expect(await outcome).toEqual({ status: "waiting" });
    expect(await door.ask({ action: "read" })).toEqual({ status: "waiting" });
    // Asking again with the same code goes on waiting for the same answer.
    const again = door.connect(code, "Claude");
    page.approve();
    expect(await again).toMatchObject({ status: "connected" });
    expect(await door.connect(code.toLowerCase(), "Claude")).toMatchObject({ status: "connected" });
  });

  test("a second page takes the place of the first once it is approved, and the first is told", async () => {
    const door = await open();
    const first = await connected(door);
    const other = makeCode();
    const second = await TestPage.enter(door.port);
    const outcome = door.connect(other, "Claude");
    await second.prove(other);
    await pause();
    expect(first.isClosed).toBe(false);
    second.approve();
    expect(await outcome).toMatchObject({ status: "connected" });
    expect(await first.next()).toEqual({ type: "bye", reason: "replaced" });
    expect(await first.next()).toBe("closed");
    const answer = door.ask({ action: "read" });
    await second.answer(nothing);
    expect(await answer).toEqual(nothing);
  });

  test("the first page stays when the second one refuses", async () => {
    const door = await open();
    const first = await connected(door);
    const other = makeCode();
    const second = await TestPage.enter(door.port);
    const outcome = door.connect(other, "Claude");
    await second.prove(other);
    second.send({ type: "bye", reason: "refused" });
    expect(await outcome).toEqual({ status: "refused" });
    const answer = door.ask({ action: "read" });
    await first.answer(nothing);
    expect(await answer).toEqual(nothing);
  });

  test("two versions are named, and nothing is proved", async () => {
    const door = await open();
    const outcome = door.connect(code, "Claude");
    const page = await TestPage.enter(door.port, { version: "9.0.0", greeting: "new" });
    expect(await outcome).toEqual({ status: "other-version", version: "9.0.0" });
    expect(page.heard.map((text) => JSON.parse(text) as unknown)).toEqual([{ type: "hello", version }]);
  });
});

describe("pages that pretend", () => {
  test("a wrong proof isn't Archi, and learns nothing more", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    const outcome = door.connect(code, "Claude");
    await page.nextHello();
    page.send({ type: "proof", proof: "ab".repeat(32) });
    expect(await page.next()).toBe("closed");
    expect(await outcome).toEqual({ status: "wrong-code" });
  });

  test("the proof of the tools can't be sent back to them", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    void door.connect(code, "Claude");
    page.send({ type: "proof", proof: (await page.nextHello()).proof });
    expect(await page.next()).toBe("closed");
  });

  test("a proof made for another port is refused", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    void door.connect(code, "Claude");
    const { nonce: toolsNonce } = await page.nextHello();
    page.send({ type: "proof", proof: await prove({ code: code.replaceAll("-", ""), role: "page", pageNonce: page.nonce, toolsNonce, port: door.port + 1 }) });
    expect(await page.next()).toBe("closed");
  });

  test.each<[string, Record<string, unknown>]>([
    ["approves itself", { type: "approved", permission: "change" }],
    ["answers a question that nobody asked", { type: "answer", id: 1, result: nothing }],
    ["proves something before being asked", { type: "proof", proof: "ab".repeat(32) }],
    ["says something unknown", { type: "explode" }],
    ["says hello twice", { type: "hello", version, nonce: makeNonce() }],
  ])("one that %s is sent away", async (_name, message) => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    page.send(message);
    expect(await page.next()).toBe("closed");
    expect(await door.ask({ action: "read" })).toEqual({ status: "not-connected" });
  });

  test("one that approves right after a wrong proof is sent away", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    const outcome = door.connect(code, "Claude");
    await page.nextHello();
    page.send({ type: "proof", proof: "ab".repeat(32) });
    page.approve();
    expect(await page.next()).toBe("closed");
    expect(await outcome).toEqual({ status: "wrong-code" });
    expect(await door.ask({ action: "read" })).toEqual({ status: "not-connected" });
  });

  test("a message that is too large ends the connection", async () => {
    const door = await open();
    const page = await TestPage.enter(door.port);
    page.sendText(" ".repeat(largestMessage + 1));
    expect(await page.next()).toBe("closed");
    // Too big, and so not even kept until its end.
    expect(page.closeCode).toBe(1009);
  });

  test("there is place for 20 pages, and again when some leave", async () => {
    const door = await open();
    const oneMore = () =>
      new Promise((resolve) => {
        const socket = new WebSocket(`ws://127.0.0.1:${door.port}`, { origin: "null" });
        socket.on("open", () => resolve("open"));
        socket.on("unexpected-response", (_request, response) => resolve(response.statusCode));
        socket.on("error", () => {});
      });
    const leaving = await Promise.all(Array.from({ length: 5 }, () => TestPage.enter(door.port)));
    let places = leaving.length;
    while ((await oneMore()) === "open" && places <= 20) places++;
    expect(places).toBe(20);
    for (const page of leaving) page.close();
    await pause();
    expect(await oneMore()).toBe("open");
  });
});

describe("while connected", () => {
  test("answers find their questions, in any order", async () => {
    const door = await open();
    const page = await connected(door);
    const asked = [door.ask({ action: "read" }), door.ask({ action: "undo", version: "a.1" })];
    const requests = [await page.next(), await page.next()];
    const [read, undo] = requests.map((request) => (request !== "closed" && request.type === "request" ? request.id : 0));
    page.send({ type: "answer", id: undo, result: nothing });
    page.send({ type: "answer", id: read, result: { status: "outdated" } });
    expect(await Promise.all(asked)).toEqual([{ status: "outdated" }, nothing]);
  });

  test("a page that leaves answers what was still open", async () => {
    const door = await open();
    const page = await connected(door);
    const asked = door.ask({ action: "read" });
    await page.next();
    page.send({ type: "bye", reason: "disconnected" });
    page.close();
    expect(await asked).toEqual({ status: "not-connected" });
    expect(await door.ask({ action: "read" })).toEqual({ status: "not-connected" });
  });

  test("a page that doesn't answer isn't waited for for ever", async () => {
    const door = await open({ find: 100, answer: 200 });
    await connected(door);
    expect(await door.ask({ action: "read" })).toEqual({ status: "no-answer" });
  });
});
