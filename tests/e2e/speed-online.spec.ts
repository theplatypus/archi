// SC-005 of the online version: how soon a change that an assistant sends through the relay is on screen, in a home with 50 walls and
// 30 openings. With 200 plans at the same time, but without a screen: tests/relay/load.test.ts.
import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { large } from "../core/fifty-walls";
import { connect, test } from "./online-relay";
import { writePlan } from "../core/build";

test("a change through the relay is on screen within a second", async ({ page, relay }, info) => {
  const file = info.outputPath("large.archi");
  writeFileSync(file, writePlan(large));
  await page.addInitScript(() => Reflect.deleteProperty(window, "showOpenFilePicker"));
  await page.goto(relay.address);
  const chooser = page.waitForEvent("filechooser");
  await page.locator(".project-name").click();
  await page.getByRole("menuitem", { name: "Open…" }).click();
  await (await chooser).setFiles(file);
  await expect(page.locator(".wall-grip")).toHaveCount(50);
  const { ask, read } = await connect(page, await relay.assistant());
  await page.evaluate(() => {
    const shown: number[] = [];
    Object.assign(window, { shown });
    const news = document.querySelector(".news");
    if (!news) throw new Error("There is no place for news");
    // Once the frame with it has been drawn.
    const seen = () =>
      requestAnimationFrame(() => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => shown.push(performance.timeOrigin + performance.now());
        port2.postMessage(undefined);
      });
    new MutationObserver(seen).observe(news, { childList: true, characterData: true, subtree: true });
  });
  const times: number[] = [];
  for (let i = 0; i < 40; i++) {
    const { version } = await read();
    await page.evaluate(() => ((window as unknown as { shown: number[] }).shown.length = 0));
    const sent = performance.timeOrigin + performance.now();
    const answer = await ask("change-plan", { version, label: `Change ${i}`, commands: [{ name: "move-wall", input: { wall: "w2", distance: i % 2 ? 300 : -300 } }] });
    expect(answer.failed, answer.text).toBe(false);
    await expect(page.locator(".news")).toHaveText(`Claude: Change ${i}`);
    const shown = await page.waitForFunction(() => (window as unknown as { shown: number[] }).shown[0]);
    times.push(((await shown.jsonValue()) ?? Number.NaN) - sent);
  }
  times.sort((a, b) => a - b);
  const at = (share: number) => Math.round(times[Math.ceil(times.length * share) - 1] ?? Number.NaN);
  console.log(`a change through the relay. ${times.length} changes: half within ${at(0.5)} ms, 95% within ${at(0.95)} ms, all within ${at(1)} ms`);
  expect(times[0]).toBeGreaterThan(0);
  expect(at(0.95)).toBeLessThan(1_000);
});

// SC-009 of the 3D view, and SC-002 of the online version: on a first visit, with 5 Mbit/s and a computer that is four times slower.
test("a first visitor can draw within 3 seconds, and nothing of 3D is made before it is shown", async ({ browser, relay }) => {
  const times: number[] = [];
  for (let i = 0; i < 8; i++) {
    const context = await browser.newContext({ viewport: { width: 1_280, height: 800 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const made: string[] = [];
      Object.assign(window, { made });
      const canvas = HTMLCanvasElement.prototype as unknown as { getContext: (this: unknown, kind: string, ...rest: unknown[]) => unknown };
      const { getContext } = canvas;
      canvas.getContext = function (kind, ...rest) {
        made.push(kind);
        return Reflect.apply(getContext, this, [kind, ...rest]);
      };
    });
    const devtools = await context.newCDPSession(page);
    await devtools.send("Network.enable");
    await devtools.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 5_000_000 / 8, uploadThroughput: 1_000_000 / 8 });
    await devtools.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const start = performance.now();
    await page.goto(relay.address, { waitUntil: "commit" });
    await page.getByRole("button", { name: "Build", exact: true }).click();
    await page.getByRole("button", { name: /^Wall/ }).click();
    times.push(performance.now() - start);
    const graphics = () => page.evaluate(() => (window as unknown as { made: string[] }).made.filter((kind) => kind.startsWith("webgl")).length);
    expect(await graphics()).toBe(0);
    if (i === 0) {
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "3D", exact: true }).click();
      await expect.poll(graphics).toBeGreaterThan(0);
    }
    await context.close();
  }
  times.sort((a, b) => a - b);
  console.log(`a first visitor can draw. ${times.length} visits: half within ${Math.round(times[3] ?? NaN)} ms, all within ${Math.round(times.at(-1) ?? NaN)} ms`);
  expect(times.at(-1)).toBeLessThan(3_000);
});
