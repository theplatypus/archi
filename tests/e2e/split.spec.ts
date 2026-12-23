// The acceptance scenarios of story 3, with real pointer gestures.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const split = page.getByRole("button", { name: "Split this wall" });
  return {
    ...room,
    split,
    chips: page.locator(".size.chip text"),
    cut: page.locator(".cut"),
    hint: page.locator(".hint"),
    /** Splits the top wall at x, in millimetres from its left end. */
    splitTop: async (x: number) => {
      await room.grab(8_000, -150);
      await room.drop();
      await split.click();
      await room.move(x, -150);
      await room.grab(x, -150);
      await room.drop();
      await expect(room.selected).toHaveCount(2);
    },
  };
}

test("1. choosing Split and pointing at the wall shows the cut and the length on each side", async ({ page }) => {
  const room = await open(page);
  await expect(room.split).toHaveCount(0);
  await room.grab(8_000, -150);
  await room.drop();
  await room.split.click();
  await expect(room.split).toHaveCount(0);
  await room.move(3_000, 3_000);
  await expect(room.hint).toHaveText("Point at a wall to split it");
  await expect(room.cut).toHaveCount(0);
  await room.move(3_000, -150);
  await expect(room.cut).toHaveCount(1);
  await expect(room.hint).toHaveText("Click to split. Esc to cancel");
  const lengths = (await room.chips.allTextContents()).map((text) => Number.parseInt(text, 10));
  expect(lengths).toHaveLength(4);
  // Inside sizes first. The pointer lands on a pixel, not exactly on 300 cm.
  expect((lengths[0] ?? 0) + (lengths[1] ?? 0)).toBe(1_000);
  expect(Math.abs(Math.min(...lengths) - 300)).toBeLessThan(3);
  await page.keyboard.press("Escape");
  await expect(room.cut).toHaveCount(0);
  await expect(room.undo).toBeDisabled();
});

test("2. a click makes two walls, both selected, and ends the tool", async ({ page }) => {
  const room = await open(page);
  await room.splitTop(5_000);
  expect(await room.walls()).toHaveLength(5);
  await expect(room.cut).toHaveCount(0);
  await expect(room.hint).toHaveCount(0);
  await expect(room.handles).toHaveCount(3);
  expect((await room.sizes()).filter((size) => size === "500 cm")).toHaveLength(2);
  await expect(room.total).toHaveText("80.0 m²");
});

test("3 and 4. dragging one half adds a connecting wall, and dragging it back removes it", async ({ page }) => {
  const room = await open(page);
  await room.splitTop(5_000);
  await room.grab(7_500, -150);
  await room.move(7_500, 2_850);
  await expect(room.total).toHaveText("65.0 m²");
  expect(await room.walls()).toHaveLength(6);
  await room.drop();
  // An L-shape from the rectangle with one split and one drag.
  expect(await room.walls()).toHaveLength(6);
  await expect(page.locator(".floor")).toHaveCount(1);
  await expect(room.selected).toHaveCount(1);

  await room.grab(7_500, 2_850);
  await room.move(7_500, -100);
  await expect(room.guides).toHaveCount(1);
  await room.drop();
  expect(await room.walls()).toHaveLength(5);
  await expect(room.total).toHaveText("80.0 m²");
  room.expectNoSurprise();
});

test("three undos go back to the rectangle", async ({ page }) => {
  const room = await open(page);
  const before = await room.walls();
  await room.splitTop(5_000);
  await room.grab(7_500, -150);
  await room.move(7_500, -1_650);
  await room.drop();
  await expect(room.total).toHaveText("87.5 m²");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.total).toHaveText("80.0 m²");
  await page.keyboard.press("ControlOrMeta+z");
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
});

test("the toolbar follows its wall, stays off the bars, and hides during a drag", async ({ page }) => {
  const room = await open(page);
  for (const [x, y] of [[5_000, -150], [10_150, 4_000], [5_000, 8_150], [-150, 4_000]] as const) {
    await room.grab(x, y);
    await room.drop();
    const { x: left, y: top } = await centreOf(room.split);
    expect(left).toBeGreaterThan(106);
    expect(top).toBeGreaterThan(70);
    expect(top).toBeLessThan(730);
  }
  await room.grab(-150, 4_000);
  await room.move(850, 4_000);
  await expect(room.split).toHaveCount(0);
  await room.drop();
  await expect(room.split).toHaveCount(1);
});

test("the words by the pointer never cover a length", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  const room = await open(page);
  await room.grab(8_000, -150);
  await room.drop();
  await room.split.click();
  for (const [x, y] of [[3_000, -150], [5_000, -150], [7_000, 8_150], [-150, 3_000], [10_150, 5_000]] as const) {
    await room.move(x, y);
    await expect(room.cut).toHaveCount(1);
    const hint = await room.hint.boundingBox();
    if (!hint) throw new Error("No words by the pointer.");
    for (const chip of await room.chips.all()) {
      const box = await chip.boundingBox();
      if (!box) throw new Error("No length.");
      const apart = box.x >= hint.x + hint.width || hint.x >= box.x + box.width || box.y >= hint.y + hint.height || hint.y >= box.y + box.height;
      expect(apart, `${await chip.textContent()} with the pointer at ${x}, ${y}`).toBe(true);
    }
  }
});
