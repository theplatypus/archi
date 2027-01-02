import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { type PageMessage, type ToolsMessage, fromPage, fromTools, isOlder, largestMessage, otherVersion, ports, readMessage, version } from "../../src/bridge/messages";
import { listCommands } from "../../src/core";
import packageFile from "../../package.json";
import agreed from "./agreed.json";

const nonce = "ab".repeat(16);
const proof = "cd".repeat(32);
const read = (schema: typeof fromTools | typeof fromPage, message: unknown) => readMessage<unknown>(schema, JSON.stringify(message));

const toolsMessages: ToolsMessage[] = [
  { type: "hello", version, nonce, name: "Claude", proof },
  { type: "request", id: 1, action: "read" },
  { type: "request", id: 1, action: "read", floor: "s2" },
  { type: "request", id: 2, action: "change", version: "a-1.0", label: "Move", commands: [{ name: "move-wall", input: { wall: "w", distance: 1 } }] },
  { type: "request", id: 3, action: "change", version: "a-1.0", commands: [{ name: "describe-plan" }] },
  { type: "request", id: 4, action: "try", version: "a-1.0", commands: [{ name: "describe-plan" }] },
  { type: "request", id: 5, action: "undo", version: "a-1.0" },
  { type: "bye", reason: "replaced" },
];
const warning = { floor: "s1", piece: "f2", opening: "o4", message: "The base cabinet is 90 cm high, the window starts at 70 cm" };
const pageMessages: PageMessage[] = [
  { type: "hello", version, nonce },
  { type: "proof", proof },
  { type: "approved", permission: "change" },
  { type: "permission", permission: "look" },
  { type: "answer", id: 1, result: { status: "read", version: "a-1.0", project: "Home", shown: "s1", selected: [{ id: "w", kind: "wall" }], mayChange: true, plan: { unit: "mm" } } },
  { type: "answer", id: 1, result: { status: "read", version: "a-1.0", project: "Home", shown: "s1", selected: [{ id: "f", kind: "piece" }], mayChange: true, plan: { unit: "mm" } } },
  { type: "answer", id: 2, result: { status: "changed", version: "a-1.1", floors: [{ floor: "s1", created: ["a"], removed: [] }], warnings: [] } },
  { type: "answer", id: 2, result: { status: "changed", version: "a-1.1", floors: [{ floor: "s1", created: ["a"], removed: [] }], warnings: [warning] } },
  { type: "answer", id: 3, result: { status: "tried", floors: [{ floor: "s1", created: ["a"], removed: [] }], warnings: [warning], plan: {} } },
  { type: "answer", id: 2, result: { status: "changed", version: "a-1.1", floors: [{ floor: "s1", created: [], removed: ["a"] }, { floor: "s2", created: ["a"], removed: [], isNew: true }, { floor: "s3", created: [], removed: ["a"], isGone: true }], warnings: [] } },
  { type: "answer", id: 2, result: { status: "changed", version: "a-1.1", floors: [{ floor: "s2", created: [], removed: [] }], warnings: [{ floor: "s2", piece: "f2", message: "Too tall" }, { floor: "s2", opening: "o4", message: "Too tall" }] } },
  { type: "answer", id: 4, result: { status: "undone", version: "a-1.2", label: "Move" } },
  { type: "answer", id: 5, result: { status: "refused", command: 1, name: "move-wall", refusal: { code: "impossible", message: "No.", reason: "no-space", wall: "w" } } },
  { type: "answer", id: 1, result: { status: "read", version: "a-1.0", project: "Home", shown: "s1", selected: [{ id: "t", kind: "step" }], mayChange: true, plan: {} } },
  { type: "answer", id: 1, result: { status: "read", version: "a-1.0", project: "Home", shown: "s1", selected: [{ kind: "level", x: 1_000.5, y: -20 }], mayChange: true, plan: {} } },
  { type: "answer", id: 2, result: { status: "changed", version: "a-1.1", floors: [{ floor: "s1", created: ["t"], removed: ["t2"], raised: [{ step: "t", x: 1, y: 2 }] }], warnings: [] } },
  { type: "answer", id: 3, result: { status: "tried", floors: [{ floor: "s1", created: ["t"], removed: [], raised: [{ step: "t", x: 1, y: 2 }] }], warnings: [], plan: {} } },
  { type: "answer", id: 5, result: { status: "refused", command: 1, name: "move-wall", refusal: { code: "impossible", message: "No.", reason: "step-in-the-way", step: "t", wall: "w" } } },
  { type: "answer", id: 6, result: { status: "look-only" } },
  { type: "bye", reason: "refused" },
];

test("there are ten ports", () => {
  expect(ports).toEqual([47_100, 47_101, 47_102, 47_103, 47_104, 47_105, 47_106, 47_107, 47_108, 47_109]);
});

describe("messages", () => {
  test.each(toolsMessages)("the page reads $type $action from the tools", (message) => expect(read(fromTools, message)).toEqual(message));
  test.each(pageMessages)("the tools read $type $result.status from the page", (message) => expect(read(fromPage, message)).toEqual(message));

  test("neither side takes the messages of its own side", () => {
    for (const message of pageMessages.filter(({ type }) => type !== "bye")) expect(read(fromTools, message)).toBeUndefined();
    for (const message of toolsMessages.filter(({ type }) => type !== "bye")) expect(read(fromPage, message)).toBeUndefined();
  });

  test.each<[string, unknown]>([
    ["nothing", null],
    ["an unknown type", { type: "explode" }],
    ["an unknown action", { type: "request", id: 1, action: "save" }],
    ["an extra field", { type: "request", id: 1, action: "read", force: true }],
    ["a floor that isn't a name", { type: "request", id: 1, action: "read", floor: 2 }],
    ["a floor beside the commands", { type: "request", id: 1, action: "change", version: "a.0", floor: "s2", commands: [{ name: "x" }] }],
    ["an extra field in a command", { type: "request", id: 1, action: "change", version: "a.0", commands: [{ name: "x", as: "user" }] }],
    ["no command", { type: "request", id: 1, action: "change", version: "a.0", commands: [] }],
    ["201 commands", { type: "request", id: 1, action: "change", version: "a.0", commands: Array(201).fill({ name: "x" }) }],
    ["no version", { type: "request", id: 1, action: "change", commands: [{ name: "x" }] }],
    ["a proof that isn't one", { type: "hello", version, nonce, name: "Claude", proof: "yes" }],
    ["a random number that is too short", { type: "hello", version, nonce: "ab", name: "Claude", proof }],
  ])("%s is refused", (_name, message) => expect(read(fromTools, message)).toBeUndefined());

  test.each<[string, object]>([
    ["no warnings", {}],
    ["a warning without its reason", { warnings: [{ floor: "s1", piece: "f2", opening: "o4" }] }],
    ["a warning without its floor", { warnings: [{ piece: "f2", opening: "o4", message: "Why" }] }],
    ["a warning about nothing", { warnings: [{ floor: "s1", message: "Why" }] }],
    ["what was created and removed without a floor", { warnings: [], created: ["a"], removed: [] }],
    ["a floor that isn't new", { warnings: [], floors: [{ floor: "s1", created: [], removed: [], isNew: false }] }],
    ["a raised side without its step", { warnings: [], floors: [{ floor: "s1", created: ["t"], removed: [], raised: [{ x: 1, y: 2 }] }] }],
    ["raised sides, and none of them", { warnings: [], floors: [{ floor: "s1", created: ["t"], removed: [], raised: [] }] }],
    ["a warning with something else", { warnings: [{ ...warning, wall: "w1" }] }],
  ])("a result with %s is refused", (_name, more) => {
    for (const result of [{ status: "changed", version: "a-1.1", floors: [] }, { status: "tried", floors: [], plan: {} }]) {
      expect(read(fromPage, { type: "answer", id: 1, result: { ...result, ...more } })).toBeUndefined();
    }
  });

  test("a plan without the floor that is shown is refused", () => {
    const plan = { status: "read", version: "a-1.0", project: "Home", selected: [], mayChange: true, plan: {} };
    expect(read(fromPage, { type: "answer", id: 1, result: { ...plan, shown: "s1" } })).toBeDefined();
    expect(read(fromPage, { type: "answer", id: 1, result: plan })).toBeUndefined();
  });

  test.each<[string, object]>([
    ["a level without its point", { kind: "level" }],
    ["a level with an id", { kind: "level", x: 1, y: 2, id: "l1" }],
    ["a step without its id", { kind: "step" }],
    ["a step with a point", { kind: "step", id: "t", x: 1, y: 2 }],
  ])("%s isn't something selected", (_name, selected) => {
    const plan = { status: "read", version: "a-1.0", project: "Home", shown: "s1", mayChange: true, plan: {} };
    expect(read(fromPage, { type: "answer", id: 1, result: { ...plan, selected: [selected] } })).toBeUndefined();
  });

  test("what isn't JSON, or is too large, is refused", () => {
    expect(readMessage(fromTools, "{")).toBeUndefined();
    const request = JSON.stringify({ type: "request", id: 1, action: "read" });
    expect(readMessage(fromTools, request.padEnd(largestMessage))).toBeDefined();
    expect(readMessage(fromTools, request.padEnd(largestMessage + 1))).toBeUndefined();
  });

  test("200 commands are fine", () => {
    expect(read(fromTools, { type: "request", id: 1, action: "change", version: "a.0", commands: Array(200).fill({ name: "x" }) })).toBeDefined();
  });
});

describe("names and labels", () => {
  const nameOf = (name: string) => (read(fromTools, { type: "hello", version, nonce, name, proof }) as { name: string }).name;
  const labelOf = (label: string) =>
    (read(fromTools, { type: "request", id: 1, action: "change", version: "a.0", label, commands: [{ name: "x" }] }) as { label?: string }).label;

  test.each([
    ["Claude", "Claude"],
    ["  Claude\n Desktop\t", "Claude Desktop"],
    ["<b>Claude</b>", "<b>Claude</b>"],
    ["Cl\u0000au\u202Ede\u200B", "Claude"],
    ["", "Assistant"],
    ["\n\u200B ", "Assistant"],
    ["a".repeat(50), `${"a".repeat(39)}…`],
    ["🏠".repeat(41), `${"🏠".repeat(39)}…`],
    ["🏠".repeat(40), "🏠".repeat(40)],
  ])("the name %j becomes %j", (given, shown) => expect(nameOf(given)).toBe(shown));

  test("a label is cleaned the same way, up to 60 characters, and an empty one is left out", () => {
    expect(labelOf(" Add a\nbathroom ")).toBe("Add a bathroom");
    expect(labelOf("a".repeat(61))).toBe(`${"a".repeat(59)}…`);
    expect(labelOf(" \n")).toBeUndefined();
  });
});

describe("versions", () => {
  test("the version is the one of the package", () => expect(version).toBe(packageFile.version));

  test("a hello of another version is recognised, whatever else it holds", () => {
    expect(otherVersion(JSON.stringify({ type: "hello", version: "9.0.0", greeting: { new: true } }))).toBe("9.0.0");
    expect(otherVersion(JSON.stringify({ type: "hello", version, nonce }))).toBeUndefined();
    expect(otherVersion(JSON.stringify({ type: "bye", version: "9.0.0" }))).toBeUndefined();
    expect(otherVersion(JSON.stringify({ type: "hello", version: "<b>9</b>" }))).toBeUndefined();
    expect(otherVersion("{")).toBeUndefined();
  });

  // Two versions that differ can't talk, so a silent change would break people who update only one side.
  test("the older of two versions is found by its first different number", () => {
    const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
    for (const older of [`${major}.${minor - 1}.99`]) expect(isOlder(older)).toBe(true);
    for (const newer of [`${major}.${minor + 10}.0`, `${major + 1}.0.0`, `${major}.${minor}.${patch + 1}`]) expect(isOlder(newer)).toBe(false);
    expect(isOlder(version)).toBe(false);
  });

  test("the commands and messages are those agreed for this version", () => {
    const schemas = [fromPage, fromTools].map((schema) => z.toJSONSchema(schema, { io: "input" }));
    const fingerprint = createHash("sha256").update(JSON.stringify([listCommands(), schemas])).digest("hex");
    expect(
      { [version]: fingerprint },
      "The commands or messages have changed. Raise the version in package.json if this one was given to anyone, then write the new fingerprint in tests/bridge/agreed.json",
    ).toEqual({ [version]: (agreed as Record<string, string>)[version] });
  });
});
