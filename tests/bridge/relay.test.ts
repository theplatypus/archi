import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { largestMessage, readMessage } from "../../src/bridge/messages";
import { makeCode, readCode } from "../../src/bridge/proof";
import { type OnlinePageMessage, type RelayMessage, fromOnlinePage, fromRelay, helloWithOtherNumber, isPlace, makeKey, number, placeOf, readKey } from "../../src/bridge/relay";
import { listCommands } from "../../src/core";
import agreed from "./agreed-online.json";

const pass = "ab".repeat(16);
const read = (schema: typeof fromRelay | typeof fromOnlinePage, message: unknown) => readMessage<unknown>(schema, JSON.stringify(message));

const relayMessages: RelayMessage[] = [
  { type: "ready", pass },
  { type: "ready" },
  { type: "asking", name: "Claude" },
  { type: "request", id: 1, action: "read" },
  { type: "request", id: 2, action: "change", version: "a-1.0", label: "Move", commands: [{ name: "move-wall", input: { wall: "w", distance: 1 } }] },
  { type: "request", id: 3, action: "undo", version: "a-1.0" },
  { type: "bye", reason: "too-late" },
];
const pageMessages: OnlinePageMessage[] = [
  { type: "hello", number },
  { type: "hello", number, pass },
  { type: "approved", permission: "change" },
  { type: "permission", permission: "look" },
  { type: "answer", id: 1, result: { status: "changed", version: "a-1.1", floors: [{ floor: "s1", created: ["a"], removed: [] }], warnings: [] } },
  { type: "bye", reason: "disconnected" },
];

describe("messages", () => {
  test.each(relayMessages)("the page reads $type $action from the relay", (message) => expect(read(fromRelay, message)).toEqual(message));
  test.each(pageMessages)("the relay reads $type from the page", (message) => expect(read(fromOnlinePage, message)).toEqual(message));

  test("neither side takes the messages of its own side", () => {
    for (const message of pageMessages.filter(({ type }) => type !== "bye")) expect(read(fromRelay, message)).toBeUndefined();
    for (const message of relayMessages.filter(({ type }) => type !== "bye")) expect(read(fromOnlinePage, message)).toBeUndefined();
  });

  test.each<[string, unknown]>([
    ["nothing", null],
    ["an unknown type", { type: "explode" }],
    ["an extra field", { type: "approved", permission: "look", force: true }],
    ["an unknown permission", { type: "approved", permission: "all" }],
    ["a wrong pass", { type: "hello", number, pass: "x" }],
    ["another number", { type: "hello", number: number + 1 }],
    ["an unknown reason", { type: "bye", reason: "bored" }],
    ["a code", { type: "hello", number, code: "K7QF2M9XPD4R" }],
  ])("the relay refuses %s", (_what, message) => expect(read(fromOnlinePage, message)).toBeUndefined());

  test("a message that is too large isn't read", () => {
    const asking = (length: number) => JSON.stringify({ type: "asking", name: "x".repeat(length) });
    expect(readMessage(fromRelay, asking(largestMessage))).toBeUndefined();
    expect(readMessage(fromRelay, asking(100))).toEqual({ type: "asking", name: `${"x".repeat(39)}…` });
  });

  test("the name of an assistant is one line of plain text, and never empty", () => {
    expect(read(fromRelay, { type: "asking", name: " Claude\n\u202Efrom  you " })).toEqual({ type: "asking", name: "Claude from you" });
    expect(read(fromRelay, { type: "asking", name: "\u200B" })).toEqual({ type: "asking", name: "Assistant" });
  });
});

describe("the number", () => {
  test("another one is told apart from nonsense, with the pass", () => {
    const say = (message: unknown) => helloWithOtherNumber(JSON.stringify(message));
    expect(say({ type: "hello", number: number + 1, pass, more: "fields" })).toEqual({ pass });
    expect(say({ type: "hello", number: 0 })).toEqual({ pass: undefined });
    expect(say({ type: "hello", number: 7, pass: 12 })).toEqual({ pass: undefined });
    for (const message of [{ type: "hello", number }, { type: "hello" }, { type: "ready", number: 7 }, null]) expect(say(message)).toBeUndefined();
    expect(helloWithOtherNumber("{")).toBeUndefined();
    expect(helloWithOtherNumber(JSON.stringify({ type: "hello", number: 7, more: "x".repeat(largestMessage) }))).toBeUndefined();
  });

  test("the commands and messages are those agreed for it", () => {
    const schemas = [fromOnlinePage, fromRelay].map((schema) => z.toJSONSchema(schema, { io: "input" }));
    const fingerprint = createHash("sha256").update(JSON.stringify([listCommands(), schemas])).digest("hex");
    expect(
      { [number]: fingerprint },
      "The commands or messages have changed. Raise the number in src/bridge/relay.ts if this one has been online, then write the new fingerprint in tests/bridge/agreed-online.json",
    ).toEqual({ [number]: (agreed as Record<string, string>)[number] });
  });
});

describe("place and key", () => {
  test("a code has one place, which is the start of its hash", async () => {
    const place = await placeOf("K7QF2M9XPD4R");
    expect(isPlace(place)).toBe(true);
    expect(await placeOf("K7QF2M9XPD4R")).toBe(place);
    expect(await placeOf("K7QF2M9XPD4S")).not.toBe(place);
    // The same, counted in another way.
    let bits = BigInt(`0x${createHash("sha256").update("archi-relay:K7QF2M9XPD4R").digest("hex").slice(0, 20)}`);
    let expected = "";
    for (let index = 0; index < 16; index++, bits >>= 5n) expected = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[Number(bits & 31n)] + expected;
    expect(place).toBe(expected);
  });

  test("a place is only what can be one", () => {
    for (const text of ["", "A".repeat(15), "A".repeat(17), `${"A".repeat(15)}0`, `${"A".repeat(15)}/`, "a".repeat(16)]) expect(isPlace(text)).toBe(false);
  });

  test("a key is new each time, leads to its place, and says nothing about the code", async () => {
    const code = readCode(makeCode()) ?? "";
    const place = await placeOf(code);
    const keys = Array.from({ length: 200 }, () => makeKey(place));
    expect(new Set(keys).size).toBe(200);
    for (const key of keys) {
      expect(readKey(key)).toEqual({ key, place });
      expect(key).not.toContain(code);
    }
    // Every character comes up at every place.
    expect(new Set(keys.flatMap((key) => Array.from(key.slice(16)))).size).toBe(32);
  });

  test("a key is found in what an assistant makes of it, and nothing else is one", () => {
    const key = makeKey("K7QF2M9XPD4RK7QF");
    for (const text of [` ${key}\n`, `"${key}"`, key.toLowerCase(), key.replace(/.{6}/g, "$& ")]) expect(readKey(text)?.key).toBe(key);
    for (const text of ["", key.slice(1), `${key}A`, `${key.slice(1)}0`, `Key ${key}`]) expect(readKey(text)).toBeUndefined();
  });
});
