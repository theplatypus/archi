// What an assistant sees and is told, with a real MCP client. The page is played by the test.
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, test } from "vitest";
import type { Result } from "../../src/bridge/messages";
import { version } from "../../src/bridge/messages";
import { makeCode } from "../../src/bridge/proof";
import { listCommands } from "../../src/core";
import { type Door, openDoor } from "../../src/mcp/door";
import { createServer } from "../../src/mcp/tools";
import { TestPage, testPorts } from "./test-page";

const closing: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of closing.splice(0).toReversed()) await close();
});

const code = makeCode();
const plan: Result = {
  status: "read",
  version: "a-1.0",
  project: "Home",
  selected: [{ id: "w1", kind: "wall" }],
  mayChange: false,
  plan: { unit: "mm", totalArea: 80 },
};

async function start({ patience = { find: 300, answer: 700 }, client: about = { name: "claude-ai", version: "1" } as { name: string; title?: string; version: string }, withDoor = true } = {}) {
  let door: Door | undefined;
  if (withDoor) {
    door = await openDoor(patience, testPorts);
    if (!door) throw new Error("Every port is taken");
    closing.push(door.close);
  }
  const client = new Client(about);
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await createServer(door).connect(theirs);
  await client.connect(ours);
  closing.push(() => client.close());
  const ask = async (name: string, input: Record<string, unknown> = {}) => {
    const { content, isError } = await client.callTool({ name, arguments: input });
    const [part] = content;
    if (content.length !== 1 || part?.type !== "text") throw new Error("Not one text");
    return { text: part.text, failed: isError === true };
  };
  return { client, ask, port: door?.port ?? 0 };
}

describe("the list", () => {
  test("has every tool that reads, described with its hints", async () => {
    const { client } = await start();
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name)).toEqual(["connect", "describe-plan"]);
    for (const { title, description, inputSchema, annotations } of tools) {
      expect(title && description).toBeTruthy();
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
      expect(annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false });
    }
    const [, reading] = tools;
    expect(reading?.description).toContain(listCommands()[0]?.description);
  });

  test("comes with instructions whose first 512 characters say how to connect and to read first", async () => {
    const { client } = await start();
    const first = client.getInstructions()?.slice(0, 512);
    for (const word of ["click Assistant", "call connect", "Call describe-plan"]) expect(first).toContain(word);
  });
});

describe("connecting", () => {
  async function asked(options: Parameters<typeof start>[0] = {}) {
    const all = await start(options);
    const page = await TestPage.enter(all.port);
    const answer = all.ask("connect", { code: `Connect to Archi with the code ${code}`.slice(-14) });
    // A test may end before the user answers.
    answer.catch(() => {});
    const hello = await page.prove(code);
    return { ...all, page, answer, hello };
  }

  test("ends with the permission that the user gave", async () => {
    for (const [permission, words] of [["change", "change it"], ["look", "only look"]] as const) {
      const { page, answer } = await asked();
      page.approve(permission);
      expect(await answer).toEqual({ failed: false, text: expect.stringContaining(words) as string });
    }
  });

  test("gives the name that the assistant shows to people, or else its technical one", async () => {
    expect((await asked()).hello?.name).toBe("claude-ai");
    expect((await asked({ client: { name: "codex-mcp-client", title: "ChatGPT", version: "1" } })).hello?.name).toBe("ChatGPT");
  });

  test("says when the user refuses", async () => {
    const { page, answer } = await asked();
    page.send({ type: "bye", reason: "refused" });
    expect(await answer).toEqual({ failed: true, text: expect.stringContaining("refused") as string });
  });

  test("says when the user hasn't answered, and connects when asked again", async () => {
    const { ask, page, answer } = await asked();
    expect(await answer).toEqual({ failed: true, text: expect.stringContaining("hasn't answered") as string });
    expect(await ask("describe-plan")).toEqual({ failed: true, text: expect.stringContaining("hasn't answered") as string });
    page.approve();
    expect(await ask("connect", { code })).toMatchObject({ failed: false });
  });

  test("says what is wrong with a code, and how to get a right one", async () => {
    const { ask, port } = await start();
    const how = "click Assistant";
    expect((await ask("connect", { code: "482 913" })).text).toMatch(new RegExp(`isn't a code.*${how}`));
    expect((await ask("connect", { code })).text).toMatch(new RegExp(`No Archi page shows this code.*${how}`));
    await TestPage.withCode(port, makeCode());
    expect((await ask("connect", { code })).text).toMatch(new RegExp(`shows another code.*${how}`));
  });

  test.each([
    ["99.0.0", "update the Archi tools of this assistant"],
    ["0.1.9", "update Archi, the page,"],
  ])("with Archi %s, says to %s", async (other, words) => {
    const { ask, port } = await start();
    const answer = ask("connect", { code });
    await TestPage.enter(port, { version: other });
    const { text, failed } = await answer;
    expect(failed).toBe(true);
    expect(text).toContain(words);
    expect(text).toContain(other);
    expect(text).toContain(version);
  });

  test("says when no port is free", async () => {
    const { ask } = await start({ withDoor: false });
    for (const [name, input] of [["connect", { code }], ["describe-plan", {}]] as const) {
      expect(await ask(name, input)).toEqual({ failed: true, text: expect.stringContaining("too many assistants") as string });
    }
  });

  test("needs exactly a code", async () => {
    const { ask } = await start();
    for (const input of [{}, { code: 12 }, { code, force: true }]) expect((await ask("connect", input)).failed).toBe(true);
  });
});

describe("describe-plan", () => {
  const notConnected = { failed: true, text: expect.stringMatching(/No Archi plan is connected.*click Assistant/) as string };

  test("says what to do before and after a connection, and gives the plan in between", async () => {
    const { ask, port } = await start();
    expect(await ask("describe-plan")).toEqual(notConnected);
    const page = await TestPage.enter(port);
    const connecting = ask("connect", { code });
    await page.prove(code);
    page.approve("look");
    await connecting;

    const reading = ask("describe-plan");
    expect(await page.answer(plan)).toMatchObject({ action: "read" });
    const { text, failed } = await reading;
    expect(failed).toBe(false);
    expect(JSON.parse(text)).toEqual({ project: "Home", version: "a-1.0", selected: [{ id: "w1", kind: "wall" }], mayChange: false, unit: "mm", totalArea: 80 });

    const silent = ask("describe-plan");
    expect(await silent).toEqual({ failed: true, text: expect.stringContaining("didn't answer") as string });
    page.send({ type: "bye", reason: "disconnected" });
    page.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await ask("describe-plan")).toEqual(notConnected);
  });
});
