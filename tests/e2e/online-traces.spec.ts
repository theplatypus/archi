// What leaves the page and when, and what is left of a plan in the relay (SC-008, SC-009).
import { expect } from "@playwright/test";
import { assistantButton, button, connect, showCode, test } from "./online-relay";

test("no connection is opened before the user asks for the code, and never to another address", async ({ page, relay }) => {
  const opened: string[] = [];
  page.on("websocket", (socket) => opened.push(socket.url()));
  page.on("request", (request) => opened.push(request.url()));
  await page.goto(relay.address);
  await assistantButton(page).click();
  await button(page, "ChatGPT").click();
  await button(page, "Close").click();
  await page.waitForTimeout(500);
  expect(opened).toEqual([`${relay.address}/`]);
  const code = await showCode(page);
  await expect.poll(() => opened.length).toBe(2);
  expect(opened[1]).toMatch(new RegExp(`^ws://127\\.0\\.0\\.1:${relay.port}/page/[2-9A-HJ-NP-Z]{16}$`));
  expect(opened[1]).not.toContain(code.replaceAll("-", ""));
  await button(page, "Close").click();
  await page.waitForTimeout(500);
  expect(opened).toHaveLength(2);
});

test("nothing of a plan, a request, a code or a key is left in what the relay keeps or writes", async ({ page, relay }) => {
  await page.goto(relay.address);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  // Words that can only come from here.
  const [room, wrong, person] = ["Zanzibarroom", "Quaggawall", "ann.marker@example.org"];
  const assistant = await relay.assistant("older", { "x-openai-user-email": person, "x-user-name": person });
  const { ask, read, code, key } = await connect(page, assistant, "Yakassistant");
  expect((await ask("name-room", { version: (await read()).version, x: 5_000, y: 4_000, name: room })).failed).toBe(false);
  await ask("place-opening", { version: (await read()).version, wall: wrong, at: 1, kind: "door" });
  const marks = [room, wrong, person, code, code.replaceAll("-", ""), key, key.slice(16)];
  const left = () => marks.filter((mark) => relay.kept.includes(mark) || relay.written.includes(mark));

  // While it is connected, something is kept: this shows that the test would see it.
  await expect.poll(() => /"?permission/.test(relay.kept)).toBe(true);
  expect(left()).toEqual([]);
  await button(page, "Disconnect").click();
  await expect.poll(async () => (await ask("describe-plan")).text).toContain("no connection");
  await relay.stop();
  expect(left()).toEqual([]);
  expect(relay.written).not.toContain("Yakassistant");
  expect(errors).toEqual([]);
});
