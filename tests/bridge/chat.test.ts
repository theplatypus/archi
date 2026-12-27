import { describe, expect, test } from "vitest";
import { type ChatPageMessage, type HelperMessage, LIMITS, chatPorts, fromChatPage, fromHelper, largest, readChatMessage } from "../../src/bridge/chat";
import { ports, version } from "../../src/bridge/messages";

const nonce = "ab".repeat(16);
const proof = "cd".repeat(32);
const read = (schema: typeof fromChatPage | typeof fromHelper, message: unknown) => readChatMessage<unknown>(schema, JSON.stringify(message), true);

const text = { kind: "text", name: "Rooms.txt", text: "Bathroom" } as const;
const picture = { kind: "picture", name: "Sketch.png", type: "image/png", data: "AAAA" } as const;

const pageMessages: ChatPageMessage[] = [
  { type: "hello", version, nonce },
  { type: "hello", version, nonce, pairing: nonce },
  { type: "proof", proof },
  { type: "pair", sign: "K7QF" },
  { type: "start", code: "K7QF-2M9X-PD4R" },
  { type: "sign-in" },
  { type: "prompt", text: "Add a bathroom", files: [text, picture] },
  { type: "stop" },
];
const helperMessages: HelperMessage[] = [
  { type: "hello", version, nonce, proof },
  { type: "hello", version, nonce, unknown: true },
  { type: "paired", pairing: nonce, key: proof },
  { type: "missing", what: "agent" },
  { type: "missing", what: "agent-old" },
  { type: "missing", what: "sign-in" },
  { type: "ready", name: "Codex", pictures: true },
  { type: "text", text: "I'll look." },
  { type: "action", id: "1", tool: "change-plan", label: "Add a bathroom", state: "doing" },
  { type: "action", id: "1", tool: "change-plan", state: "done" },
  { type: "done", outcome: { reason: "finished" } },
  { type: "done", outcome: { reason: "stopped" } },
  { type: "done", outcome: { reason: "limit" } },
  { type: "done", outcome: { reason: "limit", until: 1_800_000_000_000 } },
  { type: "done", outcome: { reason: "offline" } },
  { type: "done", outcome: { reason: "failed" } },
  { type: "ended" },
];

test("the five ports aren't those of an assistant's tools", () => {
  expect(chatPorts).toEqual([47_120, 47_121, 47_122, 47_123, 47_124]);
  expect(chatPorts.filter((port) => ports.includes(port))).toEqual([]);
});

describe("messages", () => {
  test.each(pageMessages)("the helper reads $type from the page", (message) => expect(read(fromChatPage, message)).toEqual(message));
  test.each(helperMessages)("the page reads $type from the helper", (message) => expect(read(fromHelper, message)).toEqual(message));

  test("neither side takes the messages of its own side", () => {
    for (const message of pageMessages.filter(({ type }) => type !== "hello")) expect(read(fromHelper, message)).toBeUndefined();
    for (const message of helperMessages) expect(read(fromChatPage, message)).toBeUndefined();
  });

  test.each<[string, unknown]>([
    ["nothing", null],
    ["an unknown type", { type: "run" }],
    ["an extra field", { type: "stop", now: true }],
    ["another version", { type: "hello", version: "9.0.0", nonce }],
    ["a sign with a character that is easily mistaken", { type: "pair", sign: "K0QF" }],
    ["a file with its place", { type: "prompt", text: "", files: [{ ...text, path: "/Users/me" }] }],
    ["another kind of file", { type: "prompt", text: "", files: [{ ...picture, type: "application/pdf" }] }],
    ["a picture that isn't base64", { type: "prompt", text: "", files: [{ ...picture, data: "<svg>" }] }],
    ["six files", { type: "prompt", text: "", files: Array(6).fill(text) }],
    ["texts that are too long together", { type: "prompt", text: "", files: Array(2).fill({ ...text, text: "a".repeat(LIMITS.texts / 2 + 1) }) }],
  ])("the helper refuses %s", (_name, message) => expect(read(fromChatPage, message)).toBeUndefined());

  test.each<[string, unknown]>([
    ["neither a proof nor unknown", { type: "hello", version, nonce }],
    ["both", { type: "hello", version, nonce, proof, unknown: true }],
    ["something else that is missing", { type: "missing", what: "money" }],
    ["another reason", { type: "done", outcome: { reason: "bored" } }],
  ])("the page refuses %s", (_name, message) => expect(read(fromHelper, message)).toBeUndefined());

  test("names and labels are cleaned", () => {
    expect(read(fromHelper, { type: "ready", name: " Co\u202Edex\n", pictures: true })).toMatchObject({ name: "Codex" });
    expect(read(fromHelper, { type: "ready", name: "a".repeat(50), pictures: true })).toMatchObject({ name: `${"a".repeat(39)}…` });
    expect(read(fromHelper, { type: "action", id: "1", tool: "x", label: "a".repeat(80), state: "done" })).toMatchObject({ label: `${"a".repeat(59)}…` });
  });
});

test("before the proof, only small messages are read", () => {
  const stop = JSON.stringify({ type: "stop" });
  const size = (length: number, isProved: boolean) => readChatMessage(fromChatPage, stop.padEnd(length), isProved);
  expect(size(largest.beforeProof, false)).toBeDefined();
  expect(size(largest.beforeProof + 1, false)).toBeUndefined();
  expect(size(largest.beforeProof + 1, true)).toBeDefined();
  expect(size(largest.afterProof + 1, true)).toBeUndefined();
  expect(readChatMessage(fromChatPage, "{", true)).toBeUndefined();
});
