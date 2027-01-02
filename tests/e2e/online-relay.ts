// The page for the web with a relay of its own for each test, and an assistant that comes over the web.
import { type Page, expect, test as base } from "@playwright/test";
import { RelayHere, keyIn } from "../relay/start-relay";
import { readOneFloor } from "./assistant";

export const test = base.extend<{ relay: RelayHere }>({
  // oxlint-disable-next-line no-empty-pattern -- Playwright wants to see which parts of a test are used.
  relay: async ({}, use) => {
    const relay = await RelayHere.start();
    await use(relay);
    await relay.remove();
  },
});

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
export const panel = (page: Page) => page.getByRole("complementary", { name: "Assistant" });
export const assistantButton = (page: Page) => page.locator(".top-bar .assistant");

export async function showCode(page: Page): Promise<string> {
  if (!(await panel(page).isVisible())) await assistantButton(page).click();
  await button(page, "Show the code").click();
  await expect(panel(page).locator(".sentence")).toHaveText(/^Connect to Archi with the code \S{14}$/);
  return (await panel(page).locator(".sentence b").textContent()) ?? "";
}

type Assistant = Awaited<ReturnType<RelayHere["assistant"]>>;

/** From the first click to the first answer. */
export async function connect(page: Page, assistant: Assistant, name = "Claude", permission: "change" | "look" = "change") {
  const code = await showCode(page);
  const connecting = assistant.ask("connect", { code, assistant: name });
  await expect(panel(page)).toContainText(`It calls itself ${name}`);
  if (permission === "look") await button(page, "Look only").click();
  await button(page, "Connect").click();
  const answer = await connecting;
  expect(answer.failed, answer.text).toBe(false);
  const key = keyIn(answer.text);
  const ask = (tool: string, input: Record<string, unknown> = {}) => assistant.ask(tool, { key, ...input });
  const read = async () => readOneFloor((await ask("describe-plan")).text) as { version: string; mayChange: boolean; rooms: { name: string }[] };
  return { code, key, ask, read };
}
