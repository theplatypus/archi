// User story 1 of the chat: ask next to the plan.
import { existsSync, readFileSync, rmSync } from "node:fs";
import { expect } from "@playwright/test";
import { openChat, test } from "./chat";
import { pretendChat } from "./pretend-chat";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

test("a request in the chat changes the plan, and one undo takes it back", async ({ page, helper }) => {
  helper();
  const { start, chat, press, say, field, button, errors } = await openChat(page);
  await start();
  await expect(chat).toContainText("Codex will send the whole plan, and the files you add, to its AI service. What may it do?");
  await press("Look and change");
  await expect(field).toBeFocused();
  await expect(button).toHaveText("Codex");
  await say("Add a bathroom");
  await expect(chat.locator(".mine")).toHaveText("Add a bathroom");
  await expect(chat.locator(".did")).toHaveText(["Look at the plan", "Add a bathroom"]);
  await expect(chat.locator(".did.done")).toHaveCount(2);
  await expect(chat).toContainText("There is a bathroom now, 3 by 2 metres.");
  await expect(page.locator(".room").filter({ hasText: "Bathroom" })).toContainText("5.8 m²");
  await expect(field).toHaveValue("");
  const undo = page.getByRole("button", { name: /^Undo/ });
  await undo.click();
  await expect(page.locator(".room").filter({ hasText: "Bathroom" })).toHaveCount(0);
  await expect(undo).toBeDisabled();
  expect(errors).toEqual([]);
});

test("the first time, the chat shows the sign that the helper asks about, and never again", async ({ page, helper }) => {
  const { folder } = helper();
  const { start, chat, press } = await openChat(page);
  await start();
  await press("Look only");
  await press("Close the chat");
  await expect(chat).toHaveCount(0);
  const sign = readFileSync(`${folder}/sign`, "utf8");
  expect(sign).toMatch(/^[2-9A-HJ-NP-Z]{4}$/);
  rmSync(`${folder}/sign`);
  await start();
  await expect(chat).toContainText("What may it do?");
  expect(existsSync(`${folder}/sign`)).toBe(false);
});

test("what is written before Codex is ready is sent by itself", async ({ page, helper }) => {
  helper();
  const { start, chat, say, press } = await openChat(page);
  await start();
  await say("Add a bathroom");
  await expect(chat).toContainText("Sent as soon as Codex is ready");
  await press("Look and change");
  await expect(chat).toContainText("There is a bathroom now");
});

test("the plan gets narrower, stays fitted, and gets its place back", async ({ page, helper }) => {
  helper();
  const { start, chat, press, button } = await openChat(page);
  const canvas = page.locator(".canvas");
  const before = await canvas.boundingBox();
  await start();
  const [plan, panel] = [await canvas.boundingBox(), await chat.boundingBox()];
  expect(panel).toEqual({ x: 920, y: 0, width: 360, height: 800 });
  expect(plan).toEqual({ x: 0, y: 0, width: 920, height: 800 });
  // Everything on the plan is beside the chat.
  // The plan is fitted just after the workspace has its new size.
  await expect(async () => {
    for (const part of await page.locator(".workspace .card, .wall").all()) {
      const box = await part.boundingBox();
      if (box) expect(box.x + box.width).toBeLessThanOrEqual(920);
    }
  }).toPass({ timeout: 5_000 });
  await press("Close the chat");
  expect(await canvas.boundingBox()).toEqual(before);
  await expect(button).toBeFocused();
});

test("without the helper, the chat says what is missing after a while, and can try again", async ({ page, helper }) => {
  const { start, chat, press, field, errors } = await openChat(page);
  // Something unsaved: opening the link of the helper must not ask about it.
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: "L-shape" }).click();
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.type());
    void dialog.accept();
  });
  await start();
  await expect(chat).toContainText("Starting Codex…");
  await expect(chat).toContainText("Archi Chat isn’t on this computer yet", { timeout: 15_000 });
  await expect(field).toHaveCount(0);
  helper();
  await press("Try again");
  await expect(chat).toContainText("What may it do?");
  expect([asked, errors]).toEqual([[], []]);
  await expect(page.locator(".unsaved[role]")).toBeVisible();
});

test("another program on a port of the helper doesn't keep it from starting", async ({ page, helper }) => {
  const close = await pretendChat((stranger) => stranger.beStranger());
  try {
    const { start, chat, links } = await openChat(page);
    await start();
    await expect.poll(() => links, { timeout: 3_000 }).toEqual(["archi-chat:start"]);
    helper();
    await expect(chat).toContainText("What may it do?");
  } finally {
    close();
  }
});

test("the user signs in once, and the chat goes on by itself", async ({ page, helper }) => {
  const running = helper();
  running.set("missing", "sign-in");
  const { start, chat, press, field } = await openChat(page);
  await start();
  await expect(chat).toContainText("Archi never sees your password.");
  // Before anything is sent.
  await expect(chat).toContainText("What you write, the files you add and your whole plan will go to OpenAI, once you have agreed.");
  await expect(chat).toContainText("Archi isn’t made or endorsed by OpenAI");
  await press("Continue with ChatGPT");
  // Once: whose plan it uses.
  await expect(chat).toContainText("You’re using your ChatGPT plan");
  await expect(chat).not.toContainText("What may it do?");
  await press("Got it");
  await expect(chat).toContainText("What may it do?");
  // The next key must not mean the plan.
  await expect(field).toBeFocused();
  await expect(chat).not.toContainText("Using ChatGPT plan");
  await press("Look and change");
  await expect(chat).toContainText("Using ChatGPT plan");

  await press("Close the chat");
  running.set("missing", "sign-in");
  await start();
  await press("Continue with ChatGPT");
  await expect(chat).toContainText("What may it do?");
  await expect(chat).not.toContainText("You’re using your ChatGPT plan");
});

test("a request that couldn't be answered is back in the field, with the reason", async ({ page, helper }) => {
  helper();
  const { talk, say, chat, field } = await openChat(page);
  await talk();
  for (const [request, reason] of [
    ["Lose the connection", "Codex can’t be reached."],
    ["Fail", "Codex couldn’t answer."],
  ] as const) {
    await say(request);
    await expect(chat.locator(".note").last()).toContainText(reason);
    await expect(field).toHaveValue(request);
  }
});

test("at the limit of the plan, the chat says when it goes on, and both ways lead to the settings of ChatGPT", async ({ page, helper, context }) => {
  const settings = "https://chatgpt.com/settings/usage";
  await context.route(`${settings}**`, (route) => route.fulfill({ contentType: "text/html", body: "<p>Usage</p>" }));
  helper();
  const { talk, say, chat, field, errors } = await openChat(page);
  await talk();
  await say("Reach the limit");
  const card = chat.locator(".ask");
  await expect(card).toContainText("The limit of your ChatGPT plan is reached");
  await expect(card).toContainText("Codex can answer again on 1 January at");
  await expect(field).toHaveValue("Reach the limit");
  await expect(chat.getByRole("status")).toContainText("The limit of your ChatGPT plan is reached. Codex can answer again");
  const buttons = chat.getByRole("button", { name: "Manage usage" });
  await expect(buttons).toHaveCount(2);
  for (const button of await buttons.all()) {
    const opened = context.waitForEvent("page");
    await button.click();
    const other = await opened;
    await other.waitForLoadState();
    expect(other.url()).toBe(settings);
    expect(await other.evaluate(() => [window.opener, document.referrer])).toEqual([null, ""]);
    await other.close();
  }
  // The chat goes on.
  await say("Look at my plan");
  await expect(chat.locator(".did.done")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("when Codex stops by itself the plan stays, and a new chat starts empty", async ({ page, helper }) => {
  helper();
  const { talk, say, chat, press } = await openChat(page);
  await talk();
  await say("Add a bathroom");
  await expect(chat).toContainText("There is a bathroom now");
  await say("Crash");
  await expect(chat).toContainText("Codex has stopped. Your plan is safe, with everything it had done.");
  await expect(page.locator(".room").filter({ hasText: "Bathroom" })).toBeVisible();
  await press("Start a new chat");
  await expect(chat.locator(".mine")).toHaveCount(0);
  await expect(chat).toContainText("What may it do?");
});
