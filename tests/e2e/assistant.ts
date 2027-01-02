// An assistant beside Archi: the built tools with a real MCP client, and the built page opened from disk.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type Page, expect, test as base } from "@playwright/test";
import { type WebSocket, WebSocketServer } from "ws";
import { type Assistant, startAssistant } from "../mcp/tools-program";

const folder = resolve(import.meta.dirname, "../../dist");

// As in src/bridge/messages.ts, which Playwright can't load because it takes the version from package.json.
export const { version } = JSON.parse(readFileSync(resolve(folder, "../package.json"), "utf8")) as { version: string };
export const ports = Array.from({ length: 10 }, (_, index) => 47_100 + index);

/** `address` is that of another copy of the page. */
export async function openArchi(page: Page, address = pathToFileURL(resolve(folder, "archi.html")).href) {
  const errors: string[] = [];
  /** Every try to reach the tools. */
  const tries: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (!/^(file|data):/.test(request.url())) tries.push(request.url());
  });
  page.on("websocket", (socket) => tries.push(socket.url()));
  await page.goto(address);

  const button = page.locator(".top-bar .assistant");
  const panel = page.getByRole("complementary", { name: "Assistant" });
  const press = (name: string) => panel.getByRole("button", { name }).click();
  /** Opens the panel and gives the code, as the user passes it on. */
  const code = async () => {
    if ((await panel.count()) === 0) await button.click();
    const elsewhere = panel.getByRole("button", { name: "In my assistant’s app" });
    if ((await elsewhere.count()) > 0) await elsewhere.click();
    const [, given] = /^Connect to Archi with the code (\S+)$/.exec(await panel.locator(".sentence").innerText()) ?? [];
    if (!given) throw new Error("No code is shown");
    return given;
  };
  return { page, button, panel, press, code, tries, errors };
}

type Archi = Awaited<ReturnType<typeof openArchi>>;

/** Says the sentence to the assistant and approves it in Archi. */
export async function connect(archi: Archi, assistant: Assistant, permission: "Look and change" | "Look only" = "Look and change") {
  const answer = assistant.ask("connect", { code: await archi.code() });
  await expect(archi.panel.getByRole("button", { name: "Connect" })).toBeVisible();
  await archi.press(permission);
  await archi.press("Connect");
  expect((await answer).failed).toBe(false);
  await expect(archi.panel).toContainText("is connected");
}

/** Whether pages may reach this computer, as the user decides in the settings of the browser. */
export async function setAccess(page: Page, setting: "denied" | "granted") {
  const session = await page.context().newCDPSession(page);
  const { targetInfo } = await session.send("Target.getTargetInfo");
  const browser = await page.context().browser()?.newBrowserCDPSession();
  for (const name of ["loopback-network", "local-network-access"]) {
    await browser?.send("Browser.setPermission", { permission: { name }, setting, browserContextId: targetInfo.browserContextId ?? "" });
  }
}

/** A program on a port of the tools, which says what the test wants. */
export async function pretend(greet: (page: WebSocket, port: number) => void) {
  const server = createServer((_request, response) => response.writeHead(204).end());
  await new Promise<void>((listening, failed) => {
    server.once("listening", listening);
    const next = ([first, ...others]: readonly number[]) => {
      if (first === undefined) return failed(new Error("Every port is taken"));
      server.once("error", () => next(others));
      server.listen(first, "127.0.0.1");
    };
    next(ports);
  });
  const { port } = server.address() as AddressInfo;
  const sockets = new WebSocketServer({ server });
  sockets.on("connection", (page) => greet(page, port));
  return () => {
    for (const page of sockets.clients) page.terminate();
    server.close();
    server.closeAllConnections();
  };
}

/** Starts assistants that end with their test. */
export const test = base.extend<{ start: (name?: string) => Promise<Assistant> }>({
  // Playwright wants to see here that nothing else is needed.
  // oxlint-disable-next-line no-empty-pattern
  start: async ({}, use) => {
    const running: Assistant[] = [];
    await use(async (name) => {
      const assistant = await startAssistant(resolve(folder, "archi-mcp.mjs"), name);
      running.push(assistant);
      // Once it answers, it has its port.
      await assistant.ask("describe-plan");
      return assistant;
    });
    for (const { client } of running) await client.close();
  },
});

/** What describe-plan says of a home with one floor, with that floor in place of the list. */
export function readOneFloor(text: string): unknown {
  const { floors, ...home } = JSON.parse(text) as { floors: Record<string, unknown>[] };
  if (floors.length !== 1) throw new Error(`There are ${floors.length} floors.`);
  return { ...home, ...floors[0] };
}
