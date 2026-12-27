// User story 3 of the chat: stay in control.
import { existsSync } from "node:fs";
import { expect } from "@playwright/test";
import { openChat, test } from "./chat";
import { pretendChat } from "./pretend-chat";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

test("refusing shows nothing of the plan, and ends the agent", async ({ page, helper }) => {
  const { hasEnded } = helper();
  const { start, chat, press, field, button } = await openChat(page);
  await start();
  await press("Refuse");
  await expect(chat).toContainText("You refused. Codex saw nothing of your plan.");
  await expect(field).toHaveCount(0);
  await expect(button).toHaveText("Assistant");
  await expect.poll(hasEnded, { timeout: 8_000 }).toBe(true);
});

test("who may only look can't change anything", async ({ page, helper }) => {
  helper();
  const { talk, say, chat } = await openChat(page);
  await talk("Look only");
  await say("Add a bathroom");
  await expect(chat.locator(".did.failed")).toHaveText("Add a bathroom");
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
});

test("Stop keeps what was done, and the chat goes on", async ({ page, helper }) => {
  helper();
  const { talk, say, chat, press } = await openChat(page);
  await talk();
  await say("Take your time");
  await expect(chat).toContainText("Thinking");
  await press("Stop");
  await expect(chat).toContainText("Stopped. What was already done stays, and undo takes it back.");
  await say("Add a bathroom");
  await expect(chat).toContainText("There is a bathroom now");
});

test("an agent that doesn't stop is ended after five seconds", async ({ page, helper }) => {
  helper();
  const { talk, say, chat, press } = await openChat(page);
  await talk();
  await say("Never stop");
  await expect(chat).toContainText("Thinking");
  await press("Stop");
  await expect(chat).toContainText("Codex has stopped.", { timeout: 8_000 });
});

test("closing the chat disconnects, and nothing keeps running", async ({ page, helper }) => {
  const { hasEnded } = helper();
  const { talk, press, say, button, chat } = await openChat(page);
  await talk();
  await say("Take your time");
  await expect(chat).toContainText("Thinking");
  await press("Close the chat");
  await expect(button).toHaveText("Assistant");
  await expect.poll(hasEnded, { timeout: 8_000 }).toBe(true);
});

test("the text of the agent is only text", async ({ page, helper }) => {
  helper();
  const { talk, say, chat, tries, errors } = await openChat(page);
  await talk();
  const bad = '<img src="https://example.com/x.png" onerror="document.title=1"> [link](https://example.com) **bold** javascript:alert(1)';
  await say(`Repeat ${bad}`);
  await expect(chat.locator(".log > p").getByText(bad, { exact: true }).first()).toBeVisible();
  await expect(chat.locator("img, a, b, strong")).toHaveCount(0);
  expect(tries.filter((address) => !address.includes("127.0.0.1") && !address.startsWith("archi-chat:"))).toEqual([]);
  expect(errors).toEqual([]);
});

test("a program that only pretends to be the helper gets nothing", async ({ page }) => {
  const heard: string[] = [];
  const close = await pretendChat((helper) => helper.lie(heard));
  try {
    const { start, chat } = await openChat(page);
    // This browser knows the real helper.
    await page.evaluate(() => localStorage.setItem("archi-chat", JSON.stringify({ pairing: "ab".repeat(16), key: "cd".repeat(32) })));
    await start();
    await expect.poll(() => heard.length).toBe(1);
    // It isn't asked again, and learns nothing more.
    await page.waitForTimeout(1_500);
    expect(heard).toEqual(["hello"]);
    await expect(chat).toContainText("Starting Codex…");
  } finally {
    close();
  }
});

test("a helper of another version is told", async ({ page }) => {
  const close = await pretendChat((helper) => helper.beOther());
  try {
    const { start, chat } = await openChat(page);
    await start();
    await expect(chat).toContainText("Archi and Archi Chat don’t match");
  } finally {
    close();
  }
});

test("keys in the chat never reach the plan", async ({ page, helper }) => {
  helper();
  const { talk, field, press, chat } = await openChat(page);
  await talk();
  await page.locator(".wall").first().click({ force: true });
  await expect(page.locator(".wall.selected")).toHaveCount(1);
  // After selecting, which draws the corners differently.
  const walls = await page.locator(".wall").count();
  await field.click();
  for (const key of ["Delete", "Backspace", "Escape", "ControlOrMeta+z"]) await page.keyboard.press(key);
  await chat.getByRole("button", { name: "Close the chat" }).focus();
  for (const key of ["Delete", "Backspace", "Escape"]) await page.keyboard.press(key);
  await expect(page.locator(".wall.selected")).toHaveCount(1);
  await expect(page.locator(".wall")).toHaveCount(walls);
  await press("Close the chat");
});

test("nothing that an agent may not do leaves a trace", async ({ page, helper }) => {
  helper();
  const { talk, say, chat } = await openChat(page);
  await talk();
  await say("Do forbidden things");
  await expect(chat).toContainText("refused refused refused");
  await expect(chat.locator(".did")).toHaveCount(0);
  expect(existsSync("/tmp/archi-was-here")).toBe(false);
});
