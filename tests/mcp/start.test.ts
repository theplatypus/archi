import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { get } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import WebSocket from "ws";
import { ports } from "../../src/bridge/messages";
import { makeCode } from "../../src/bridge/proof";
import { TestPage } from "./test-page";
import { type Assistant, buildTools, startAssistant } from "./tools-program";

let tools: Awaited<ReturnType<typeof buildTools>>;
const running: Assistant[] = [];

beforeAll(async () => {
  tools = await buildTools();
}, 30_000);
afterAll(() => tools.remove());
afterEach(async () => {
  for (const assistant of running.splice(0)) await assistant.client.close();
});

async function start(...options: [name?: string, protocol?: "newest" | "older"]): Promise<Assistant & { port: number }> {
  const assistant = await startAssistant(tools.program, ...options);
  running.push(assistant);
  // Once it answers, it has its port.
  await assistant.ask("describe-plan");
  return { ...assistant, port: portOf(assistant.pid) };
}

/** The port that a program listens on. Another assistant on this computer can have the first ones. */
function portOf(pid: number): number {
  const listed = execFileSync("lsof", ["-nP", "-a", "-p", String(pid), "-iTCP", "-sTCP:LISTEN", "-Fn"], { encoding: "utf8" });
  return Number(/:(\d+)$/m.exec(listed)?.[1]);
}

function knock(port: number, host = "127.0.0.1"): Promise<{ status: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    get({ host, port, path: "/anything" }, (response) => {
      let body = "";
      response.on("data", (part) => (body += String(part)));
      response.on("end", () => resolve({ status: response.statusCode, body }));
    }).on("error", reject);
  });
}

/** "open", or the status that the door answers instead. */
function enter(port: number, headers: Record<string, string>): Promise<string> {
  return new Promise((resolve) => {
    const { Origin: origin, ...others } = headers;
    const page = new WebSocket(`ws://127.0.0.1:${port}`, { headers: others, ...(origin && { origin }) });
    page.on("open", () => {
      page.close();
      resolve("open");
    });
    page.on("unexpected-response", (_request, response) => resolve(String(response.statusCode)));
    page.on("error", (error) => resolve(error.message));
  });
}

function alive(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

describe("the built tools", () => {
  test.each(["newest", "older"] as const)("answer an assistant that speaks the %s protocol", async (protocol) => {
    const assistant = await start("Claude", protocol);
    const { tools: listed } = await assistant.client.listTools();
    expect(listed.map((tool) => tool.name)).toEqual(expect.arrayContaining(["connect", "describe-plan", "add-wall", "change-plan"]));
    expect((await assistant.ask("describe-plan")).text).toContain("No Archi plan is connected");
    expect(ports).toContain(assistant.port);

    const [code, page] = [makeCode(), await TestPage.enter(assistant.port)];
    const connected = assistant.ask("connect", { code });
    expect(await page.prove(code)).toMatchObject({ name: "Claude" });
    page.approve();
    expect((await connected).failed).toBe(false);
  });

  test("answer a web request with nothing", async () => {
    const { port } = await start();
    expect(await knock(port)).toEqual({ status: 204, body: "" });
  });

  test("listen on this computer only", async () => {
    const { port } = await start();
    await expect(knock(port, "::1")).rejects.toThrow("ECONNREFUSED");
  });

  test("let in a page from disk or in development, and no website", async () => {
    const { port } = await start();
    expect(await enter(port, { Origin: "null" })).toBe("open");
    expect(await enter(port, { Origin: "http://localhost:4179" })).toBe("open");
    expect(await enter(port, { Origin: "https://example.com" })).toBe("403");
    expect(await enter(port, { Origin: "http://localhost.example.com" })).toBe("403");
    expect(await enter(port, {})).toBe("403");
    expect(await enter(port, { Origin: "null", Host: `example.com:${port}` })).toBe("403");
  });

  test("take another port each when several assistants use them", async () => {
    const both = [await start("Claude"), await start("Another")];
    expect(new Set(both.map((assistant) => assistant.port)).size).toBe(2);
    for (const { port } of both) expect(ports).toContain(port);
  });

  test("end with the assistant, even with a page connected", async () => {
    const { port, pid, client } = await start();
    const page = new WebSocket(`ws://127.0.0.1:${port}`, { origin: "null" });
    page.on("error", () => {});
    await once(page, "open");
    running.pop();
    const asked = performance.now();
    await client.close();
    expect(alive(pid)).toBe(false);
    // The client waits two seconds before it stops a program that doesn't end by itself.
    expect(performance.now() - asked).toBeLessThan(1500);
  });

  test("end by themselves when the assistant is gone before it said anything", async () => {
    const program = spawn(process.execPath, [tools.program], { stdio: ["pipe", "ignore", "ignore"] });
    const ended = once(program, "exit").then(([code]) => code as number);
    const late = new Promise<string>((resolve) => setTimeout(resolve, 5000, "still running"));
    program.stdin.end();
    const result = await Promise.race([ended, late]);
    program.kill();
    expect(result).toBe(0);
  });
});
