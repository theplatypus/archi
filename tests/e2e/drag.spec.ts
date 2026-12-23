// The acceptance scenarios of story 1, with real pointer gestures.
import { expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

const START = ["1000 cm", "1060 cm", "1060 cm", "800 cm", "860 cm", "860 cm"];

test("1. the room opens with its sizes and area", async ({ page }) => {
  const room = await openRoom(page);
  expect(await room.sizes()).toEqual(START);
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.undo).toBeDisabled();
});

test("2. dragging the left wall 100 cm to the right", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await expect(room.selected).toHaveCount(1);
  await room.move(850, 4_500);
  // Up to date before letting go. The selected wall shows all its sizes.
  await expect(room.total).toHaveText("72.0 m²");
  expect(await room.sizes()).toContain("900 cm");
  await room.drop();
  expect(await room.sizes()).toEqual(["800 cm", "800 cm", "860 cm", "860 cm", "900 cm", "960 cm", "960 cm"]);
  room.expectNoSurprise();
});

test("3. dragging a corner freely shows its angle", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await room.drop();
  await expect(room.handles).toHaveCount(2);
  const handle = await centreOf(room.handles.last());
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 90, handle.y + 40, { steps: 8 });
  await expect(room.angle).toHaveText(/^\d+°$/);
  expect(await room.angle.textContent()).not.toBe("90°");
  await page.mouse.up();
  await expect(room.angle).toHaveCount(0);
  const sizes = await room.sizes();
  expect(sizes).toContain("800 cm");
  expect(sizes).toContain("1000 cm");
});

test("4. an impossible place stops the plan, says why, and the drag goes on", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await room.move(10_500, 3_000);
  await expect(room.reason).toHaveText("No space left");
  const stopped = await room.walls();
  await room.move(11_000, 5_000);
  expect(await room.walls()).toEqual(stopped);
  await room.move(4_850, 3_000);
  await expect(room.reason).toHaveCount(0);
  await expect(room.total).toHaveText("40.0 m²");
  await room.drop();
  room.expectNoSurprise();
});

test("5. Escape drops the drag, even while the button stays down", async ({ page }) => {
  const room = await openRoom(page);
  const before = await room.walls();
  await room.grab(-150, 3_000);
  await room.move(2_000, 3_000);
  await page.keyboard.press("Escape");
  await expect(room.total).toHaveText("80.0 m²");
  await room.move(3_000, 3_000);
  await room.drop();
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
});

test("6. one undo restores the room, by button or keyboard, and redo brings the drag back", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await room.drop();
  const before = await room.walls();
  await room.grab(-150, 3_000);
  for (const x of [900, -2_000, 12_000, 1_850]) await room.move(x, 3_000);
  await room.drop();
  await expect(room.total).toHaveText("64.0 m²");
  await room.undo.click();
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(room.total).toHaveText("64.0 m²");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.redo).toBeEnabled();
});

test("letting go outside the window drops the drag, coming back continues it", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await page.mouse.move(-50, 400, { steps: 5 });
  await room.move(850, 3_000);
  await expect(room.total).toHaveText("72.0 m²");
  await page.mouse.move(-50, 400, { steps: 5 });
  await room.drop();
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.undo).toBeDisabled();
});

test("losing the window in the middle of a drag drops it", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await room.move(2_000, 3_000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await room.move(3_000, 3_000);
  await room.drop();
  await expect(room.total).toHaveText("80.0 m²");
});

test("Snap attracts to alignments and shows a guide, unless it is off or Alt is held", async ({ page }) => {
  const room = await openRoom(page);
  await room.grab(-150, 3_000);
  await room.drop();
  const from = await centreOf(room.handles.last());
  const pull = async (dx: number, dy: number) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  };
  await pull(100, 5);
  await expect(room.guides).toHaveCount(1);
  await page.keyboard.down("Alt");
  await page.mouse.move(from.x + 100, from.y + 6);
  await expect(room.guides).toHaveCount(0);
  await page.keyboard.up("Alt");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.getByRole("button", { name: "Snap" }).click();
  await pull(100, 5);
  await expect(room.guides).toHaveCount(0);
  await page.mouse.up();
});

test("a click selects a wall without moving it, and a click on empty space clears it", async ({ page }) => {
  const room = await openRoom(page);
  const before = await room.sizes();
  await room.grab(5_000, -150);
  await room.drop();
  await expect(room.selected).toHaveCount(1);
  await expect(room.undo).toBeDisabled();
  await room.grab(5_000, 2_000);
  await room.drop();
  await expect(room.selected).toHaveCount(0);
  expect(await room.sizes()).toEqual(before);
});
