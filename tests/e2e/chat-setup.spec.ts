// User story 5 of the chat: get it ready once. What is missing, and the way on from it.
import { type Page, expect } from "@playwright/test";
import { openChat, test } from "./chat";
import { pretendChat } from "./pretend-chat";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

const DOWNLOAD = "https://chatgpt.com/download";

/** What opens beside Archi. OpenAI's page is played by the test, so that nothing leaves the computer. */
async function openBeside(page: Page, press: () => Promise<void>) {
  await page.context().route(`${DOWNLOAD}**`, (route) => route.fulfill({ contentType: "text/html", body: "<p>Download ChatGPT</p>" }));
  const opened = page.context().waitForEvent("page");
  await press();
  const other = await opened;
  await other.waitForLoadState();
  return other;
}

test("without Archi Chat, the page explains how to install it, also offline", async ({ page, context, helper }) => {
  const { start, chat, press, errors } = await openChat(page);
  const address = page.url();
  await start();
  await expect(chat).toContainText("Archi Chat isn’t on this computer yet", { timeout: 15_000 });
  await context.setOffline(true);
  const guide = await openBeside(page, () => press("How to install it"));
  const text = guide.locator("body");
  await expect(text).toContainText("npm run install-chat");
  await expect(text).toContainText("If the chat shows the same ones, click");
  await expect(text).toContainText("npm run install-chat -- remove");
  // Only what is about the chat.
  await expect(text).not.toContainText("archi.mcpb");
  await guide.close();
  await context.setOffline(false);
  // Archi waits as it was, and goes on after the installation.
  expect(page.url()).toBe(address);
  helper();
  await press("Try again");
  await expect(chat).toContainText("What may it do?");
  expect(errors).toEqual([]);
});

for (const { missing, title, way } of [
  { missing: "agent", title: "Codex isn’t on this computer yet", way: "Get the ChatGPT app" },
  { missing: "agent-old", title: "Codex is too old for this chat", way: "Update the ChatGPT app" },
])
  test(`"${title}" leads to OpenAI's page, and the chat goes on afterwards`, async ({ page, helper }) => {
    const running = helper();
    running.set("missing", missing);
    const { start, chat, press, field, tries } = await openChat(page);
    await start();
    await expect(chat.getByRole("alert")).toContainText(title);
    await expect(field).toHaveCount(0);
    // Not before the user asks for it.
    expect(tries.filter((one) => one.includes("chatgpt"))).toEqual([]);
    const other = await openBeside(page, () => press(way));
    expect(other.url()).toBe(DOWNLOAD);
    expect(await other.evaluate(() => [window.opener, document.referrer])).toEqual([null, ""]);
    await other.close();
    running.set("missing", "");
    await press("Try again");
    await expect(chat).toContainText("What may it do?");
  });

test("Archi Chat of another version has to be installed again", async ({ page }) => {
  const close = await pretendChat((stranger) => stranger.beOther());
  try {
    const { start, chat, press } = await openChat(page);
    await start();
    await expect(chat).toContainText("Archi and Archi Chat don’t match");
    await expect(chat.getByRole("button", { name: "Try again" })).toBeVisible();
    const guide = await openBeside(page, () => press("How to install it"));
    await expect(guide.locator("body")).toContainText("npm run build");
  } finally {
    close();
  }
});
