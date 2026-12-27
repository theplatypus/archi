// How a conversation starts, goes on and ends, with an agent played by the test.
import { existsSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { Lacks } from "../../src/chat/agent";
import { type Program, buildHelper } from "./helper-program";
import { type Pretend, readFailure, talk } from "./talking";

let program: Program;
const closing: (() => void)[] = [];
beforeAll(async () => {
  program = await buildHelper();
}, 30_000);
afterAll(() => program.remove());
afterEach(() => closing.splice(0).forEach((close) => close()));

function start(pretend?: Pretend, patience?: number) {
  const chat = talk(program, pretend, patience);
  closing.push(chat.service.end);
  return chat;
}

describe("how an answer ends", () => {
  test("a failure is told apart, and the conversation goes on", async () => {
    const chat = start();
    await chat.begin();
    expect((await chat.ask("Reach the limit")).outcome).toEqual({ reason: "limit", until: Date.parse("2030-01-01T10:00:00Z") });
    expect((await chat.ask("Lose the connection")).outcome).toEqual({ reason: "offline" });
    expect((await chat.ask("Fail")).outcome).toEqual({ reason: "failed" });
    expect((await chat.ask("Hello")).outcome).toEqual({ reason: "finished" });
  });

  test("the user stops it", async () => {
    const chat = start();
    await chat.begin();
    const answer = chat.ask("Take your time");
    await chat.until("text");
    chat.service.hear({ type: "stop" });
    expect((await answer).outcome).toEqual({ reason: "stopped" });
    // Too late: nothing happens.
    chat.service.hear({ type: "stop" });
    expect((await chat.ask("Hello")).outcome).toEqual({ reason: "finished" });
  });

  test("an agent that doesn't stop is ended", async () => {
    const chat = start({}, 200);
    await chat.begin();
    chat.service.hear({ type: "prompt", text: "Never stop", files: [] });
    await chat.until("text");
    chat.service.hear({ type: "stop" });
    await chat.until("ended");
    expect(chat.isClosed()).toBe(true);
  });

  test("an agent that crashes ends the conversation", async () => {
    const chat = start();
    await chat.begin();
    chat.service.hear({ type: "prompt", text: "Crash", files: [] });
    // Not that it couldn't answer, which would ask the user to try again.
    await expect.poll(() => chat.said.map(({ type }) => type)).toEqual(["ended"]);
    await expect.poll(() => existsSync(chat.folder())).toBe(false);
  });

  test("failures that aren't known are failures", () => {
    for (const error of [new Error("no"), undefined, "no", { code: "x" }]) expect(readFailure(error)).toEqual({ reason: "failed" });
    expect(readFailure({ code: -32_003, data: { resetsAt: "soon" } })).toEqual({ reason: "limit" });
    expect(readFailure({ code: -32_000 })).toBeInstanceOf(Lacks);
  });
});

describe("what is missing", () => {
  test("the page learns it, nothing is started, and nothing stays", async () => {
    for (const missing of ["agent", "agent-old"] as const) {
      const chat = start({ missing });
      chat.start();
      expect(await chat.until("missing")).toEqual({ type: "missing", what: missing });
      expect(chat.isClosed()).toBe(true);
      expect(existsSync(chat.folder())).toBe(false);
    }
  });

  test("after signing in the chat goes on, and the user can try twice", async () => {
    let tries = 0;
    const pretend: Pretend = {
      missing: "sign-in",
      signIn: () => {
        tries++;
        if (tries === 2) pretend.missing = undefined;
        return Promise.resolve(tries === 2);
      },
    };
    const chat = start(pretend);
    chat.start();
    await chat.until("missing");
    expect(tries).toBe(0);
    chat.service.hear({ type: "sign-in" });
    await chat.until("missing");
    chat.service.hear({ type: "sign-in" });
    await chat.until("ready");
    expect(tries).toBe(2);
  });

  test("in the middle of a chat, the user signs in and the same conversation goes on", async () => {
    const chat = start();
    await chat.begin();
    chat.service.hear({ type: "prompt", text: "Forget me", files: [] });
    expect(await chat.until("missing")).toEqual({ type: "missing", what: "sign-in" });
    chat.service.hear({ type: "sign-in" });
    await chat.until("ready");
    // The pretend agent counts from 100 when a session goes on.
    expect(JSON.parse((await chat.ask("Hello")).text)).toMatchObject({ calls: 100, key: "pass 2" });
  });

  test("when the pass ends, the agent starts again and goes on", async () => {
    const pretend: Pretend = {};
    const chat = start(pretend);
    await chat.begin();
    // Nothing was said yet, so there is nothing to go on with.
    pretend.ended = 1;
    expect(JSON.parse((await chat.ask("Hello")).text)).toMatchObject({ calls: 0, key: "pass 2" });
    pretend.ended = 2;
    expect(JSON.parse((await chat.ask("Hello")).text)).toMatchObject({ calls: 100, key: "pass 3" });
    expect(JSON.parse((await chat.ask("Hello")).text)).toMatchObject({ key: "pass 3" });
    expect(existsSync(chat.folder())).toBe(true);
  }, 15_000);
});
