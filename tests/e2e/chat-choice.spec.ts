// User story 2 of the chat: choose where to talk.
import { type Page, expect } from "@playwright/test";
import { connect } from "./assistant";
import { openChat, test } from "./chat";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

/** Archi with the buttons of the Assistant panel. The ones of the chat are in `chat`. */
async function openPanel(page: Page) {
  const archi = await openChat(page);
  return { ...archi, press: archi.pressInPanel };
}

test("the panel offers both ways, with what happens and what each needs", async ({ page }) => {
  const { button, panel, errors } = await openChat(page);
  // Nothing mentions the chat to someone who doesn't use an assistant.
  await expect(page.getByText(/chat|codex/i)).toHaveCount(0);
  await button.click();
  await expect(panel).toContainText("Where do you want to talk?");
  const ways = panel.locator(".way");
  await expect(ways).toHaveText([
    "Here, next to my planOpens a chat in Archi. Nothing to copy.You need: Codex on this computer. Archi helps you the first time.",
    "In my assistant’s appStay in ChatGPT or Claude. You paste one sentence there.You need: its app on this computer, with Archi’s tools.",
  ]);
  expect(errors).toEqual([]);
});

test("nothing leaves the page before the choice, and each way only looks for what it needs", async ({ page, helper }) => {
  const { button, press, tries, panel, start, chat } = await openPanel(page);
  await button.click();
  await page.waitForTimeout(1_200);
  expect(tries).toEqual([]);
  const ports = () => new Set(tries.map((address) => /:(\d+)\//.exec(address)?.[1]?.slice(0, 4)));
  await press("In my assistant’s app");
  await expect.poll(() => tries.length).toBeGreaterThan(5);
  expect(ports()).toEqual(new Set(["4710"]));
  await press("Back");
  await expect(panel).toContainText("Where do you want to talk?");
  await page.waitForTimeout(300);
  const { length } = tries;
  await page.waitForTimeout(1_200);
  expect(tries).toHaveLength(length);
  helper();
  await start();
  await expect(chat).toContainText("What may it do?");
  expect(ports()).toContain("4712");
});

test("the assistant's app gives the sentence, what to do with it, and a way back, with the keyboard alone", async ({ page }) => {
  const { button, panel } = await openChat(page);
  const press = (key: string) => page.keyboard.press(key);
  await button.focus();
  await press("Enter");
  const elsewhere = panel.getByRole("button", { name: "In my assistant’s app" });
  for (let i = 0; i < 30 && !(await elsewhere.evaluate((one) => one === document.activeElement)); i++) await press("Tab");
  await press("Enter");
  await expect(panel.getByRole("button", { name: "Copy" })).toBeFocused();
  await expect(panel).toContainText("Paste it there, then come back here and click Connect.");
  const sentence = await panel.locator(".sentence").innerText();
  await press("Tab");
  await expect(panel.getByRole("button", { name: "Back" })).toBeFocused();
  await press("Enter");
  await expect(elsewhere).toBeFocused();
  // The code that was shown isn't worth anything any more.
  await press("Enter");
  expect(await panel.locator(".sentence").innerText()).not.toBe(sentence);
});

test("an assistant from its own app works without the helper of the chat", async ({ page, start }) => {
  const archi = await openPanel(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
  await expect(archi.chat).toHaveCount(0);
});

test("one assistant at a time: a new chat takes the place of the other one, and says so", async ({ page, start, helper }) => {
  helper();
  const archi = await openPanel(page);
  await archi.talk();
  await archi.say("Add a bathroom");
  await expect(archi.chat).toContainText("There is a bathroom now");

  // From the chat to the app.
  await archi.button.click();
  await archi.press("Disconnect");
  await expect(archi.chat).toContainText("Codex is disconnected.");
  const assistant = await start("Claude");
  await connect(archi, assistant);
  expect((await assistant.ask("describe-plan")).text).toContain("Bathroom");
  await expect(archi.button).toHaveText("Claude");

  // And back.
  await page.getByRole("button", { name: "Start a new chat" }).click();
  await expect(page.locator(".news")).toHaveText("Claude is disconnected. The chat takes its place");
  await expect(archi.chat).toContainText("What may it do?");
  expect((await assistant.ask("describe-plan")).failed).toBe(true);
  await page.getByRole("button", { name: "Look and change" }).click();
  await expect(archi.button).toHaveText("Codex");
  expect(archi.errors).toEqual([]);
});
