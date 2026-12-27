// What the agent of the chat gets, and what it doesn't. See contracts/agent.md. codex.test.ts has what only Codex needs.
import { existsSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { type Program, buildHelper } from "./helper-program";
import { readCall, talk } from "./talking";

let program: Program;
const closing: (() => void)[] = [];
beforeAll(async () => {
  program = await buildHelper();
}, 30_000);
afterAll(() => program.remove());
afterEach(() => closing.splice(0).forEach((close) => close()));

function start() {
  const chat = talk(program);
  closing.push(chat.service.end);
  return chat;
}

describe("what the agent gets", () => {
  test("Archi's tools without connecting, an empty folder, and no keys", async () => {
    const chat = start();
    expect(await chat.begin()).toEqual({ type: "ready", name: "Codex", pictures: true });
    process.env["ARCHI_TEST_SECRET"] = "secret";
    const { text } = await chat.ask("What have you got?");
    const { env, files, tools, folder } = JSON.parse(text) as { env: Record<string, string>; files: string[]; tools: string[]; folder: string };
    // The system adds the last one by itself.
    expect(Object.keys(env).filter((name) => name !== "__CF_USER_TEXT_ENCODING").toSorted()).toEqual(["ACCESS_TOKEN", "PATH"]);
    expect(files).toEqual([]);
    expect(folder).toContain("archi-chat-");
    expect(tools).toEqual(expect.arrayContaining(["describe-plan", "change-plan", "try-change", "undo-change"]));
    expect(tools).not.toContain("connect");
  });

  test("the plan once its user has approved, and nothing before or afterwards", async () => {
    const chat = start();
    await chat.begin();
    const before = await chat.ask("Look at my plan");
    expect(before.actions.at(-1)).toMatchObject({ tool: "describe-plan", state: "failed" });
    const page = await chat.approve("look");
    const answer = chat.ask("Look at my plan");
    await page.answer({ status: "nothing-to-undo" });
    await answer;
    page.close();
    await expect.poll(async () => (await chat.ask("Look at my plan")).text).toContain("The user has disconnected the chat");
  });

  test("the files of a message, without where they are, and a slash as ordinary text", async () => {
    const chat = start();
    await chat.begin();
    const { text } = await chat.ask("/compact", [
      { kind: "picture", name: "Sketch.png", type: "image/png", data: "AAAA" },
      { kind: "text", name: "Rooms.txt", text: "Bathroom" },
    ]);
    const { heard } = JSON.parse(text) as { heard: string[] };
    expect(heard).toEqual(["The user added the picture “Sketch.png”:", "image/png AAAA", expect.stringContaining("Bathroom"), "The user wrote: /compact"]);
  });
});

describe("what the agent doesn't get", () => {
  test("a yes for anything but a call of Archi's tools, and never for longer than once", async () => {
    const chat = start();
    await chat.begin();
    expect((await chat.ask("May you?")).text).toBe("yes no no");
  });

  test("files or commands from the page, and other actions aren't shown", async () => {
    const chat = start();
    await chat.begin();
    const { text, actions } = await chat.ask("Do forbidden things");
    expect(text).toBe("refused refused refused");
    expect(actions).toEqual([]);
    expect(existsSync("/tmp/archi-was-here")).toBe(false);
  });

  test("a call counts as Archi's only when it surely is", () => {
    expect(readCall({ server: "archi", tool: "change-plan", arguments: { label: "Add a door" } })).toEqual({ tool: "change-plan", label: "Add a door" });
    expect(readCall({ server: "archi", tool: "describe-plan", arguments: {} })).toEqual({ tool: "describe-plan" });
    for (const other of [undefined, null, "archi", {}, { server: "archi" }, { server: "Archi", tool: "x" }, { tool: "change-plan" }, { command: "archi" }]) expect(readCall(other)).toBeUndefined();
  });
});
