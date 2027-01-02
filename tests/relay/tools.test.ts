// What an assistant sees and is told when it comes through the relay, with a real MCP client. Tests of what is the
// same as with the local tools are in tests/mcp/tools.test.ts.
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, test } from "vitest";
import type { Result } from "../../src/bridge/messages";
import { listCommands } from "../../src/core";
import { createServer } from "../../src/mcp/tools";
import type { KeyedOutcome, KeyedReply } from "../../src/mcp/wording";
import { PretendPage, PretendRelay } from "./pretend-page";

const closing: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of closing.splice(0)) await close();
});

const code = "K7QF-2M9X-PD4R";
const seen = "a-1.4";
const changed: Result = { status: "changed", version: "a-1.5", floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [] };

async function clientOf(way?: Parameters<typeof createServer>[0], about: { name: string; title?: string; version: string } = { name: "claude-ai", version: "1" }) {
  const client = new Client(about);
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await createServer(way).connect(theirs);
  await client.connect(ours);
  closing.push(() => client.close());
  const call = async (name: string, input: Record<string, unknown> = {}) => {
    const { content, isError } = await client.callTool({ name, arguments: input });
    const [part] = content;
    if (content.length !== 1 || part?.type !== "text") throw new Error("Not one text");
    return { text: part.text, failed: isError === true };
  };
  return { client, call };
}

/** With the rules of a real connection behind the tools. */
async function start(about?: { name: string; title?: string; version: string }) {
  const relay = new PretendRelay();
  const page = new PretendPage(relay);
  await page.hello();
  const way = { connectWithKey: (_code: string, name: string) => relay.room.connect(name), askWithKey: relay.room.ask.bind(relay.room) };
  return { relay, page, ...(await clientOf(way, about)) };
}
const until = async (isSo: () => boolean) => {
  while (!isSo()) await new Promise((resolve) => setImmediate(resolve));
};

/** With a relay that always says this. */
const saying = (outcome: KeyedOutcome, reply: KeyedReply = { status: "busy" }) =>
  clientOf({ connectWithKey: () => Promise.resolve(outcome), askWithKey: () => Promise.resolve(reply) });

describe("the list", () => {
  test("has the same tools as the local one, and all but connect take a key", async () => {
    const [online, local] = [await start(), await clientOf()];
    const [{ tools }, { tools: same }] = [await online.client.listTools(), await local.client.listTools()];
    expect(tools.map(({ name }) => name)).toEqual(same.map(({ name }) => name));
    expect(tools).toHaveLength(listCommands().length + 4);
    for (const [index, tool] of tools.entries()) {
      const { inputSchema, ...rest } = tool;
      const { inputSchema: before, ...restBefore } = same[index] ?? tool;
      if (tool.name === "connect") {
        expect(Object.keys(inputSchema.properties ?? {})).toEqual(["code", "assistant"]);
        expect(inputSchema.required).toEqual(["code"]);
        expect(tool.description).toMatch(/answers with a key.*every other tool.*40 seconds/);
        continue;
      }
      expect(rest).toEqual(restBefore);
      const { key, ...properties } = inputSchema.properties as Record<string, object>;
      expect(key).toMatchObject({ type: "string", maxLength: 200 });
      expect(properties).toEqual(before.properties ?? {});
      expect(inputSchema.required?.toSorted()).toEqual([...(before.required ?? []), "key"].toSorted());
      expect(inputSchema.additionalProperties).toBe(false);
    }
  });

  test("its instructions say early how to connect, that there is a key, and to read first", async () => {
    const instructions = (await start()).client.getInstructions() ?? "";
    for (const words of ["click Assistant", "call connect", "a key", "Call describe-plan"]) expect(instructions.slice(0, 512)).toContain(words);
    expect(instructions).toContain("in the user's browser");
    // The rest is the same.
    const local = (await clientOf()).client.getInstructions() ?? "";
    expect(instructions.split("\n").slice(1)).toEqual(local.split("\n").slice(1));
  });
});

describe("from the code to a change", () => {
  test("an assistant connects, reads and changes with its key, which the page never gets", async () => {
    const { page, call } = await start();
    const connecting = call("connect", { code, assistant: "Claude" });
    await until(() => page.last?.type === "asking");
    expect(page.last).toEqual({ type: "asking", name: "Claude" });
    await page.send({ type: "approved", permission: "change" });
    const { text, failed } = await connecting;
    expect(failed).toBe(false);
    expect(text).toMatch(/^Connected\. The key is .*don't show it.*change it.*describe-plan/);
    const key = /The key is (\w{42})\./.exec(text)?.[1] ?? "";

    const through = async (name: string, input: Record<string, unknown>, result: Result) => {
      const heard = page.heard.length;
      const told = call(name, { ...input, key });
      await until(() => page.heard.length > heard);
      const request = page.last;
      await page.send({ type: "answer", id: page.asked, result });
      return { request, ...(await told) };
    };
    const id = expect.any(Number) as number;
    const plan: Result = { status: "read", version: seen, project: "Home", shown: "s1", selected: [], mayChange: true, plan: { unit: "mm" } };
    expect(await through("describe-plan", {}, plan)).toMatchObject({ request: { type: "request", id, action: "read" }, failed: false });

    expect((await through("describe-plan", { floor: "s2" }, plan)).request).toEqual({ type: "request", id, action: "read", floor: "s2" });

    const wall = { from: { corner: "c1" }, to: { x: 1, y: 2 }, kind: "wall" };
    const commands = [{ name: "add-wall", input: wall }];
    const one = await through("add-wall", { ...wall, version: seen }, changed);
    expect(one.request).toEqual({ type: "request", id, action: "change", version: seen, commands });
    expect(JSON.parse(one.text)).toEqual({ version: "a-1.5", floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [] });
    expect((await through("change-plan", { version: seen, label: "Add a wall", commands }, changed)).request).toEqual({ type: "request", id, action: "change", version: seen, label: "Add a wall", commands });
    expect((await through("try-change", { version: seen, commands }, { status: "tried", floors: [], warnings: [], plan: {} })).request).toEqual({ type: "request", id, action: "try", version: seen, commands });
    for (const [name, input] of [["add-floor", { where: "above", walls: "same" }], ["set-floor", { floor: "s2", name: "Attic" }], ["delete-floor", { floor: "s2" }], ["add-wall", { ...wall, floor: "s2" }]] as const) {
      const done = await through(name, { ...input, version: seen }, changed);
      expect(done.request).toEqual({ type: "request", id, action: "change", version: seen, commands: [{ name, input }] });
      expect(done.failed).toBe(false);
      const refusal = { code: "unknown-element", message: "The home has no floor s2.", id: "s2" };
      expect(await through(name, { ...input, version: seen }, { status: "refused", command: 0, name, refusal })).toMatchObject({ failed: true, text: expect.stringContaining("no floor s2") as string });
    }
    const step = { points: [{ wall: "w1", distance: 3_000 }, { wall: "w3", distance: 7_000 }], newStep: "t" };
    for (const [name, input] of [["add-step", step], ["move-step-line", { step: "t", line: 1, distance: 100 }], ["move-step-point", { step: "t", point: 1, to: { x: 1, y: 2 } }], ["set-level", { x: 1, y: 2, height: -300 }], ["delete-steps", { steps: ["t"] }]] as const) {
      const raised: Result = { ...changed, floors: [{ floor: "s1", created: ["t"], removed: [], raised: [{ step: "t", x: 1, y: 2 }] }] };
      const done = await through(name, { ...input, version: seen }, raised);
      expect(done.request).toEqual({ type: "request", id, action: "change", version: seen, commands: [{ name, input }] });
      expect(JSON.parse(done.text)).toMatchObject({ floors: [{ raised: [{ step: "t", x: 1, y: 2 }] }] });
      const refusal = { code: "impossible", message: "Steps can't cross.", reason: "steps-cross", step: "t", floor: "s1" };
      expect(await through(name, { ...input, version: seen }, { status: "refused", command: 0, name, refusal })).toMatchObject({ failed: true, text: expect.stringContaining("The cause is step t on floor s1.") as string });
    }
    expect((await through("undo-change", { version: seen }, { status: "undone", version: "a-1.6", label: "Add a wall" })).request).toEqual({ type: "request", id, action: "undo", version: seen });
    expect(await through("add-wall", { ...wall, version: seen }, { status: "look-only" })).toMatchObject({ failed: true, text: expect.stringContaining("only lets you look") as string });
  });

  test("the name is the one it gives, or else the one of its program", async () => {
    for (const [input, name] of [[{ assistant: "Le Chat" }, "Le Chat"], [{ assistant: "  " }, "ChatGPT"], [{}, "ChatGPT"]] as const) {
      const { page, call } = await start({ name: "openai-mcp", title: "ChatGPT", version: "1" });
      const connecting = call("connect", { code, ...input });
      await until(() => page.last?.type === "asking");
      expect(page.last).toEqual({ type: "asking", name });
      await page.send({ type: "bye", reason: "refused" });
      expect((await connecting).failed).toBe(true);
    }
  });

  test("without a key, with a wrong one or with something else, the page isn't asked", async () => {
    const { page, call } = await start();
    const connecting = call("connect", { code });
    await until(() => page.last?.type === "asking");
    await page.send({ type: "approved", permission: "change" });
    await connecting;
    const heard = page.heard.length;
    for (const key of [undefined, 12, "", "A".repeat(42), "A".repeat(201)]) {
      for (const [name, input] of [["describe-plan", {}], ["add-wall", { version: seen }], ["undo-change", { version: seen }]] as const) {
        expect((await call(name, { ...input, ...(key === undefined ? {} : { key }) })).failed).toBe(true);
      }
    }
    expect(page.heard).toHaveLength(heard);
  });
});

describe("what it is told", () => {
  test("when the user hasn't answered, it gets the key and goes on with it, which is no failure", async () => {
    const { call } = await saying({ status: "waiting", key: "THE-KEY" });
    const { text, failed } = await call("connect", { code });
    expect(failed).toBe(false);
    expect(text).toMatch(/click Connect in Archi.*describe-plan with this key: THE-KEY\..*don't call connect again/);
  });

  test("with “Look only”, that it may only look", async () => {
    const { call } = await saying({ status: "connected", permission: "look", key: "THE-KEY" });
    expect((await call("connect", { code })).text).toMatch(/only look/);
  });

  test.each<[Exclude<KeyedOutcome["status"], "connected" | "waiting">, RegExp]>([
    ["no-code", /wrong, too old, or was used before.*click Assistant/],
    ["refused", /refused.*or closed it.*new code/],
    ["away", /for a moment.*still works.*shortly/],
    ["too-many", /Wait a minute/],
  ])("connecting: %s", async (status, words) => {
    const { call } = await saying({ status });
    expect(await call("connect", { code })).toEqual({ failed: true, text: expect.stringMatching(words) as string });
  });

  test.each<[KeyedReply["status"], RegExp]>([
    ["not-connected", /no connection with this key.*character by character.*click Assistant/],
    ["waiting", /hasn't answered.*same key/],
    ["away", /for a moment.*Nothing was sent.*shortly/],
    ["no-answer", /may have made the change or not.*describe-plan/],
    ["too-many", /too much at once.*Nothing was sent.*same key/],
    ["too-large", /too large.*Nothing was changed/],
  ])("asking: %s", async (status, words) => {
    const { call } = await saying({ status: "no-code" }, { status } as KeyedReply);
    expect(await call("undo-change", { version: seen, key: "k" })).toEqual({ failed: true, text: expect.stringMatching(words) as string });
  });
});
