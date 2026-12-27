// Nothing keeps running when the chat is over, however it ends. See "Ending" of contracts/agent.md, and SC-008.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { chatPorts } from "../../src/bridge/chat";
import { makeCode } from "../../src/bridge/proof";
import { type Helper, type Program, buildHelper, startHelper } from "./helper-program";
import { TestChatPage } from "./test-chat-page";

let program: Program;
const running: Helper[] = [];
beforeAll(async () => {
  program = await buildHelper();
}, 30_000);
afterAll(() => program.remove());
afterEach(async () => {
  for (const helper of running.splice(0)) await helper.end();
});

/** A helper of its own for each test. Another one on this computer would answer in its place, so there must be none. */
async function start() {
  const helper = startHelper(program);
  running.push(helper);
  const port = await expect.poll(() => findPort(helper), { timeout: 5_000 }).toBeGreaterThan(0).then(() => findPort(helper));
  return { helper, port };
}

function findPort({ process }: Helper): number {
  try {
    const listed = execFileSync("lsof", ["-nP", "-a", "-p", String(process.pid), "-iTCP", "-sTCP:LISTEN", "-Fn"], { encoding: "utf8" });
    return chatPorts.find((port) => listed.includes(`:${port}\n`)) ?? 0;
  } catch {
    return 0;
  }
}

const isRunning = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** A chat whose agent has started two programs that don't want to end. */
async function chat() {
  const { helper, port } = await start();
  const before = new Set(readdirSync(tmpdir()));
  const page = await TestChatPage.unknown(port);
  expect(await page.next()).toMatchObject({ type: "paired" });
  page.send({ type: "start", code: makeCode() });
  expect(await page.next()).toMatchObject({ type: "ready" });
  page.send({ type: "prompt", text: "Start others", files: [] });
  const message = await page.next();
  const pids = JSON.parse(message !== "closed" && message.type === "text" ? message.text : "") as number[];
  expect(pids.map(isRunning)).toEqual([true, true, true]);
  const folders = readdirSync(tmpdir()).filter((name) => name.startsWith("archi-chat-") && !before.has(name)).map((name) => join(tmpdir(), name));
  expect(folders.length).toBeGreaterThan(0);
  const nothingIsLeft = () => expect.poll(() => [...pids.filter(isRunning), ...folders.filter(existsSync)], { timeout: 5_000 }).toEqual([]);
  return { helper, page, pids, nothingIsLeft };
}

describe("nothing runs five seconds after", () => {
  test("the page has left, and the helper ends too", async () => {
    const { helper, page, nothingIsLeft } = await chat();
    page.leave();
    await nothingIsLeft();
    await expect.poll(helper.hasEnded, { timeout: 5_000 }).toBe(true);
  }, 15_000);

  test("the helper was ended by force", async () => {
    const { helper, page, nothingIsLeft } = await chat();
    helper.process.kill("SIGKILL");
    await nothingIsLeft();
    expect(page.isClosed).toBe(true);
  }, 15_000);

  test("the helper was asked to end", async () => {
    const { helper, nothingIsLeft } = await chat();
    helper.process.kill("SIGTERM");
    await nothingIsLeft();
  }, 15_000);

  test("the agent was ended by force", async () => {
    const { page, pids, nothingIsLeft } = await chat();
    process.kill(pids[0] ?? 0, "SIGKILL");
    await nothingIsLeft();
    const last: unknown[] = [];
    for (let message = await page.next(); message !== "closed"; message = await page.next()) last.push(message);
    expect(last.at(-1)).toEqual({ type: "ended" });
  }, 15_000);
});

test("a second helper ends at once, and the first one goes on", async () => {
  const { helper, port } = await start();
  const second = startHelper(program);
  running.push(second);
  await expect.poll(second.hasEnded, { timeout: 5_000 }).toBe(true);
  expect(second.process.exitCode).toBe(0);
  expect(helper.hasEnded()).toBe(false);
  (await TestChatPage.enter(port)).leave();
}, 15_000);
