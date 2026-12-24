// The whole screen in every state of the assistant: nothing moves, everything can be reached, and has a name (FR-025).
import { expect } from "@playwright/test";
import { openArchi, test } from "./assistant";
import { expectNames, outOfReach, zones } from "./whole-screen";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

for (const size of [
  { width: 1280, height: 800 },
  { width: 760, height: 600 },
]) {
  test(`in a window of ${size.width} pixels, no zone moves and every control can be reached and has a name`, async ({ page, start }) => {
    await page.setViewportSize(size);
    const archi = await openArchi(page);
    const before = await zones(page);
    const check = async (when: string) => {
      expect(await zones(page), when).toEqual(before);
      expect(await outOfReach(page), when).toEqual([]);
      await expectNames(page);
    };
    const news = page.locator(".news");
    const assistant = await start("An assistant with a remarkably long name");
    const version = async () => (JSON.parse((await assistant.ask("describe-plan")).text) as { version: string }).version;
    const change = async (label: string) => {
      const move = { name: "move-wall", input: { wall: "w2", distance: 200 } };
      expect((await assistant.ask("change-plan", { version: await version(), label, commands: [move] })).failed).toBe(false);
      await expect(news).toContainText(label.slice(0, 20));
    };

    const code = await archi.code();
    await check("the code is shown");
    await archi.panel.getByText("First time?").click();
    await check("its help is open");
    const answer = assistant.ask("connect", { code });
    await expect(archi.panel).toContainText("wants to connect");
    await check("the assistant asks");
    await archi.press("Connect");
    await answer;
    await check("it is connected");
    await archi.press("Look only");
    await check("it may only look");
    await archi.press("Look and change");

    await change("A change with a label that is as long as a label can possibly be");
    await check("a change is announced, with the panel open");
    await archi.button.click();
    await change("Another change, with the panel closed");
    await check("a change is announced");
    const wall = await page.locator('.wall-grip[data-id="w1"]').boundingBox();
    await page.mouse.click((wall?.x ?? 0) + (wall?.width ?? 0) / 4, (wall?.y ?? 0) + (wall?.height ?? 0) / 2);
    await expect(page.getByRole("toolbar", { name: "Selected wall" })).toBeVisible();
    await change("A third change, with a wall selected");
    await check("a change is announced, with a wall selected");
    await page.getByRole("button", { name: "Wall settings" }).click();
    await change("A fourth change, with the settings open");
    await check("a change is announced, with the settings open");
    await assistant.ask("undo-change", { version: await version() });
    await expect(news).toContainText("Undo");
    await check("the assistant undoes");
    await assistant.client.close();
    await expect(news).toContainText("is disconnected");
    await check("it has gone");
    expect(archi.errors).toEqual([]);
  });
}

test("the keyboard is enough to connect, change what the assistant may do, undo its change and disconnect", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");
  const tabTo = async (name: RegExp) => {
    for (let i = 0; i < 40 && !name.test(await focused()); i++) await page.keyboard.press("Tab");
    expect(await focused()).toMatch(name);
  };
  await archi.button.focus();
  await page.keyboard.press("Enter");
  const answer = assistant.ask("connect", { code: await archi.code() });
  await expect(archi.panel).toContainText("wants to connect");
  await tabTo(/^Connect$/);
  await page.keyboard.press("Enter");
  expect((await answer).failed).toBe(false);

  const { version } = JSON.parse((await assistant.ask("describe-plan")).text) as { version: string };
  await assistant.ask("change-plan", { version, label: "Larger", commands: [{ name: "move-wall", input: { wall: "w2", distance: 500 } }] });
  await expect(page.locator(".total")).not.toHaveText("80.0 m²");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator(".total")).toHaveText("80.0 m²");

  await tabTo(/^Look only/);
  await page.keyboard.press("Space");
  await expect.poll(async () => (JSON.parse((await assistant.ask("describe-plan")).text) as { mayChange: boolean }).mayChange).toBe(false);
  await tabTo(/^Disconnect$/);
  await page.keyboard.press("Enter");
  await expect(archi.button).toHaveText("Assistant");
  expect((await assistant.ask("describe-plan")).failed).toBe(true);
});
