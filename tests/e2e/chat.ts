// The chat beside Archi: the built page opened from disk, and the built helper with an agent played by the test.
import { type Page, expect } from "@playwright/test";
import { type Helper, type Program, buildHelper, startHelper } from "../chat/helper-program";
import { openArchi, test as base } from "./assistant";

/**
 * Notes when the page opens the link of the helper, and keeps it from the system. Where Archi Chat is installed, the browser would ask whether to open it,
 * and take every click and key until someone answers.
 */
async function keepLink(page: Page): Promise<readonly string[]> {
  const links: string[] = [];
  await page.exposeFunction("noteLink", (link: string) => links.push(link));
  await page.addInitScript(() => {
    const { prototype } = HTMLIFrameElement;
    const src = Object.getOwnPropertyDescriptor(prototype, "src");
    Object.defineProperty(prototype, "src", {
      ...src,
      set(this: HTMLIFrameElement, link: string) {
        if (link.startsWith("archi-chat:")) (window as unknown as { noteLink: (link: string) => void }).noteLink(link);
        else src?.set?.call(this, link);
      },
    });
  });
  return links;
}

/** `address` is that of another copy of the page. */
export async function openChat(page: Page, address?: string) {
  const links = await keepLink(page);
  const archi = await openArchi(page, address);
  const chat = page.getByRole("complementary", { name: "Chat" });
  const field = chat.getByRole("textbox", { name: "Message" });
  const press = (name: string) => chat.getByRole("button", { name, exact: true }).click();
  return {
    ...archi,
    /** Every time that the page has tried to start the helper. */
    links,
    chat,
    field,
    /** In the chat. */
    press,
    pressInPanel: archi.press,
    start: async () => {
      if ((await archi.panel.count()) === 0) await archi.button.click();
      await archi.press("Here, next to my plan");
      await expect(chat).toBeVisible();
    },
    say: async (text: string) => {
      await field.fill(text);
      await field.press("Enter");
    },
    /** Starts the chat, and allows it to look and change. */
    talk: async (permission: "Look and change" | "Look only" = "Look and change") => {
      await archi.button.click();
      await archi.press("Here, next to my plan");
      await press(permission);
      await expect(chat.locator(".note")).toHaveCount(0);
    },
  };
}

export const test = base.extend<{ helper: () => Helper }, { program: Program }>({
  program: [
    // Playwright wants to see here that nothing else is needed.
    // oxlint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const program = await buildHelper();
      await use(program);
      program.remove();
    },
    { scope: "worker" },
  ],
  helper: async ({ program }, use) => {
    const running: Helper[] = [];
    await use(() => {
      const helper = startHelper(program);
      running.push(helper);
      return helper;
    });
    for (const helper of running) await helper.end();
  },
});
