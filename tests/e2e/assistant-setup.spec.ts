// Several tools at once, ports that are taken, other versions, and a browser that keeps Archi from this computer.
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect } from "@playwright/test";
import { connect, openArchi, setAccess, test, version } from "./assistant";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

const dist = resolve(import.meta.dirname, "../../dist");

test("two assistants have the tools at once: one connects, then the other", async ({ page, start }) => {
  const archi = await openArchi(page);
  const [first, second] = [await start("Claude"), await start("ChatGPT")];
  await connect(archi, first);
  await expect(archi.button).toHaveText("Claude");
  expect((await first.ask("describe-plan")).failed).toBe(false);
  expect((await second.ask("describe-plan")).text).toContain("No Archi plan is connected");

  await archi.press("Disconnect");
  await connect(archi, second);
  await expect(archi.button).toHaveText("ChatGPT");
  expect((await second.ask("describe-plan")).failed).toBe(false);
  await expect(async () => expect((await first.ask("describe-plan")).text).toContain("No Archi plan is connected")).toPass();
});

test("tools that find every port taken start, and say what to do", async ({ start }) => {
  const taken = Array.from({ length: 10 }, (_, index) => {
    const server = createServer();
    // Already taken by another program is just as well.
    server.on("error", () => {});
    return server.listen(47_100 + index, "127.0.0.1");
  });
  try {
    await expect.poll(() => taken.length).toBe(10);
    const assistant = await start("Claude");
    expect((await assistant.client.listTools()).tools.length).toBeGreaterThan(10);
    for (const tool of ["connect", "describe-plan"]) {
      expect(await assistant.ask(tool, tool === "connect" ? { code: "K7QF-2M9X-PD4R" } : {})).toEqual({ failed: true, text: expect.stringMatching(/too many assistants.*close other assistants/) });
    }
  } finally {
    for (const server of taken) server.close();
  }
});

for (const [other, inArchi, inAssistant] of [
  ["99.0.0", /^The tools in your assistant are older than Archi\..*comes with Archi/, /has to update the Archi tools/],
  ["0.0.1", /^Archi is older than the tools in your assistant\..*Update Archi/, /has to update Archi, the page/],
] as const) {
  test(`with a page of version ${other}, both sides say which one to update`, async ({ page, start }, testInfo) => {
    const html = readFileSync(resolve(dist, "archi.html"), "utf8");
    expect(html).toContain(version);
    const file = testInfo.outputPath("archi.html");
    writeFileSync(file, html.replaceAll(version, other));
    const archi = await openArchi(page, pathToFileURL(file).href);
    const assistant = await start("Claude");
    const answer = await assistant.ask("connect", { code: await archi.code() });
    expect(answer.failed).toBe(true);
    expect(answer.text).toMatch(inAssistant);
    await expect(archi.panel.getByRole("alert")).toHaveText(inArchi);
  });
}

test("when the browser keeps Archi from this computer, Archi says how to allow it", async ({ page }) => {
  const archi = await openArchi(page);
  await setAccess(page, "denied");
  // As browsers do that enforce it: Chrome 159 doesn't yet, for a page from disk.
  await page.evaluate(() => (window.fetch = () => Promise.reject(new TypeError("Failed to fetch"))));
  const code = await archi.code();
  await expect(archi.panel.getByRole("alert")).toHaveText(/browser doesn’t let Archi reach.*Allow it/);
  expect(await archi.code()).toBe(code);
  await setAccess(page, "granted");
  await expect(archi.panel.getByRole("alert")).toHaveCount(0);
});

test("nothing is said about the browser while tools can be reached, or when there are none", async ({ page, start }) => {
  const archi = await openArchi(page);
  await archi.code();
  await page.waitForTimeout(1_500);
  await expect(archi.panel.getByRole("alert")).toHaveCount(0);
  // Refused, but the browser lets Archi through all the same.
  await archi.button.click();
  const assistant = await start("Claude");
  await setAccess(page, "denied");
  await archi.code();
  await page.waitForTimeout(1_500);
  await expect(archi.panel.getByRole("alert")).toHaveCount(0);
  await connect(archi, assistant);
});

test("“First time?” says how to add the tools, and what to do when nothing happens", async ({ page }) => {
  const archi = await openArchi(page);
  // Before the panel looks around: it would find the tools of an assistant that runs on this computer anyway.
  await setAccess(page, "denied");
  await page.evaluate(() => (window.fetch = () => Promise.reject(new TypeError("Failed to fetch"))));
  await archi.code();
  await archi.panel.getByText("First time?").click();
  for (const words of ["archi.mcpb", "ChatGPT", "README", "Quit your assistant"]) await expect(archi.panel).toContainText(words);
  // In the smallest window with the longest message, it scrolls, and leaves the bar below alone.
  await page.setViewportSize({ width: 760, height: 600 });
  await expect(archi.panel.getByRole("alert")).toBeVisible();
  const [box, bar] = [await archi.panel.boundingBox(), await page.locator(".view-bar").boundingBox()];
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(bar?.y ?? 0);
  const last = archi.panel.getByText("Nothing happens?");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 0.95 });
});

test("the page only looks for tools on this computer, and never for the relay of the page for the web", async ({ page, start }) => {
  const reached = new Set<string>();
  page.on("request", (request) => reached.add(request.url()));
  page.on("websocket", (socket) => reached.add(socket.url()));
  const archi = await openArchi(page);
  const address = page.url();
  const assistant = await start("Claude");
  await connect(archi, assistant);
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
  await archi.press("Disconnect");
  // Also while nobody comes.
  await archi.code();
  await page.waitForTimeout(2_500);
  const others = [...reached].filter((url) => url !== address && !/^(data|blob):/.test(url));
  expect(others.length).toBeGreaterThan(0);
  expect(others.filter((url) => !/^(http|ws):\/\/127\.0\.0\.1:4710\d\/$/.test(url))).toEqual([]);
});
