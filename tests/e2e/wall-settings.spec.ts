// The acceptance scenarios of story 7, with real clicks and typing.
import { type Page, expect, test } from "@playwright/test";
import { openRoom } from "./plan-on-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const click = async (x: number, y: number) => {
    await room.grab(x, y);
    await room.drop();
  };
  return {
    ...room,
    click,
    settings: button("Wall settings"),
    split: button("Split this wall"),
    lock: button("Lock in place"),
    unlock: button("Unlock"),
    remove: button("Delete"),
    field: page.getByRole("textbox", { name: "Thickness in centimetres" }),
    error: page.getByRole("alert"),
    padlocks: page.locator(".lock"),
    lit: page.locator(".lock.lit"),
    areas: page.locator(".room .area"),
    /** A partition from the top wall to the bottom one. */
    divide: async (x: number) => {
      await button("Build").click();
      await page.getByRole("button", { name: "Partition" }).click();
      await click(x, -150);
      await click(x, 8_150);
      for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
    },
  };
}

test("1. a thinner outer wall keeps the inside sizes, and the outside ones shrink", async ({ page }) => {
  const room = await open(page);
  await room.click(-150, 3_000);
  await room.settings.click();
  await expect(room.field).toHaveValue("30");
  // White on dark, also under the pointer.
  await expect(room.settings).toHaveCSS("background-color", "rgb(58, 74, 105)");
  await room.field.click();
  await page.keyboard.type("20");
  // Shown before Enter.
  await expect.poll(room.sizes).toContain("1050 cm");
  await expect(room.undo).toBeDisabled();
  await page.keyboard.press("Enter");
  const sizes = await room.sizes();
  expect(sizes.filter((size) => size === "1050 cm")).toHaveLength(2);
  expect(sizes).toContain("1000 cm");
  expect(sizes).toContain("800 cm");
  await expect(room.total).toHaveText("80.0 m²");

  await room.field.fill("300");
  await expect(room.error).toHaveText("From 1 to 200 cm.");
  // Clicking another wall drops it, and shows the thickness of that one.
  await room.click(5_000, -150);
  await expect(room.error).toHaveCount(0);
  await expect(room.field).toHaveValue("30");
  // A possible one is kept instead.
  await room.field.fill("40");
  await room.click(5_000, 8_150);
  await expect.poll(room.sizes).toContain("870 cm");
  await room.undo.click();
  await room.undo.click();
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("2. the padlock locks a wall, and the same button unlocks it", async ({ page }) => {
  const room = await open(page);
  await expect(room.padlocks).toHaveCount(0);
  await room.click(5_000, -150);
  await room.lock.click();
  await expect(room.padlocks).toHaveCount(1);
  await expect(room.lock).toHaveCount(0);
  await room.unlock.click();
  await expect(room.padlocks).toHaveCount(0);
  await expect(room.lock).toHaveCount(1);
});

test("3. a locked wall holds, and its padlock lights up without a dialog", async ({ page }) => {
  const room = await open(page);
  await room.click(5_000, -150);
  await room.lock.click();
  const before = await room.walls();

  await room.grab(3_000, -150);
  await room.move(3_000, 1_500);
  await expect(room.lit).toHaveCount(1);
  await expect(room.reason).toHaveText("Locked wall");
  await room.drop();
  await expect(room.lit).toHaveCount(0);
  // Something else that would move it.
  await room.grab(-150, 3_000);
  await room.move(1_500, 3_000);
  await expect(room.lit).toHaveCount(1);
  await room.drop();

  await room.click(3_000, -150);
  await page.keyboard.press("Delete");
  await expect(room.lit).toHaveCount(1);
  await expect(room.reason).toHaveText("Locked wall");
  await expect(room.lit).toHaveCount(0);
  await room.split.click();
  await expect(room.lit).toHaveCount(1);
  await expect(room.split).toHaveCount(1);
  expect(await room.walls()).toEqual(before);
  room.expectNoSurprise();
});

test("4. deleting a partition joins the rooms without a question, and one undo brings it back", async ({ page }) => {
  const room = await open(page);
  await room.divide(4_000);
  await expect(room.areas).toHaveCount(2);
  await room.click(4_000, 2_500);
  await room.remove.click();
  await expect(room.areas).toHaveText(["80.0 m²"]);
  await expect(room.split).toHaveCount(0);
  await room.undo.click();
  await expect(room.areas).toHaveCount(2);
  await room.click(4_000, 2_500);
  await page.keyboard.press("Backspace");
  await expect(room.areas).toHaveCount(1);
  room.expectNoSurprise();
});

test("Backspace in the thickness field corrects the text and deletes nothing", async ({ page }) => {
  const room = await open(page);
  await room.click(-150, 3_000);
  await room.settings.click();
  await room.field.click();
  await page.keyboard.press("End");
  for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
  expect(await room.walls()).toHaveLength(4);
  await expect(room.error).toHaveText("Enter a thickness in centimetres.");
  await page.keyboard.press("Escape");
  await expect(room.field).toHaveValue("30");
});
