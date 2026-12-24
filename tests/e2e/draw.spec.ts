// The acceptance scenarios of story 6, with real clicks and keys.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

async function open(page: Page, shape?: "Rectangle" | "L-shape" | "Blank") {
  const room = await openRoom(page);
  await page.getByRole("button", { name: "Build" }).click();
  if (shape) await page.getByRole("button", { name: shape }).click();
  return {
    ...room,
    click: async (x: number, y: number) => {
      await room.move(x, y);
      await page.mouse.down();
      await page.mouse.up();
    },
    wall: page.getByRole("button", { name: /^Wall/ }),
    hint: page.locator(".hint"),
    chip: page.locator(".size.chip text"),
    names: page.locator(".room text:not(.area)"),
    areas: page.locator(".room .area"),
  };
}

test("1. the wall being drawn shows its length, its angle and what attracts it", async ({ page }) => {
  const room = await open(page, "Blank");
  await room.wall.click();
  await room.click(1_000, 1_000);
  await room.move(5_000, 1_060);
  await expect(room.chip).toHaveText("400 cm");
  await expect(room.guides).toHaveCount(1);
  await expect(room.angle).toHaveCount(0);
  await room.click(5_000, 1_060);
  await room.move(5_060, 4_000);
  await expect(room.angle).toHaveText("90°");
  await room.move(8_000, 4_060);
  await expect(room.angle).toHaveText("135°");
  // Alt suspends the angles.
  await page.keyboard.down("Alt");
  await room.move(5_200, 4_000);
  await expect(room.angle).not.toHaveText("90°");
  await page.keyboard.up("Alt");
  room.expectNoSurprise();
});

test("2 and 3. a room of 400 × 300 cm, typing lengths and closing on the first corner", async ({ page }) => {
  const room = await open(page, "Blank");
  await expect(room.total).toHaveText("0.0 m²");
  await room.wall.click();
  await room.click(2_000, 2_000);
  await room.move(3_500, 2_050);
  await page.keyboard.type("400");
  await expect(room.hint).toHaveText("400 cm, press Enter");
  await expect(room.chip).toHaveText("400 cm");
  await page.keyboard.press("Enter");
  // Enter didn't press the button that still had the focus.
  await expect(room.wall).toHaveAttribute("aria-pressed", "true");
  expect(await room.walls()).toHaveLength(1);
  await room.move(6_050, 3_500);
  await page.keyboard.type("300");
  await page.keyboard.press("Enter");
  await room.click(2_000, 5_050);
  await expect(room.names).toHaveCount(0);
  await room.click(2_050, 2_050);
  await expect(room.names).toHaveText(["Room"]);
  await expect(room.total).toHaveText("10.0 m²");
  await expect(room.hint).toHaveText("Click to start");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  expect((await room.sizes()).filter((size) => size === "370 cm" || size === "430 cm")).not.toHaveLength(0);
  room.expectNoSurprise();
});

test("4. a wall that would cross another one says why, and clicking adds nothing", async ({ page }) => {
  const room = await open(page);
  await room.wall.click();
  await room.click(5_000, 4_000);
  await room.move(11_000, 4_000);
  await expect(room.reason).toHaveText("Walls can't cross");
  await room.click(11_000, 4_000);
  expect(await room.walls()).toHaveLength(4);
  await expect(room.undo).toBeDisabled();
});

test("5. Escape ends the chain and keeps its walls, then leaves the tool", async ({ page }) => {
  const room = await open(page, "Blank");
  await room.wall.click();
  await room.click(1_000, 1_000);
  await room.click(5_000, 1_000);
  await room.move(5_000, 3_000);
  await page.keyboard.press("Escape");
  expect(await room.walls()).toHaveLength(1);
  await expect(room.wall).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(room.wall).toHaveAttribute("aria-pressed", "false");
  expect(await room.walls()).toHaveLength(1);
});

test("6. starting again replaces the plan without a question, and one undo brings it back", async ({ page }) => {
  const room = await open(page);
  const before = await room.walls();
  await page.getByRole("button", { name: "L-shape" }).click();
  await expect(room.total).toHaveText("65.0 m²");
  await page.getByRole("button", { name: "Blank" }).click();
  await expect(room.total).toHaveText("0.0 m²");
  await page.getByRole("button", { name: "Rectangle" }).click();
  await expect(room.total).toHaveText("80.0 m²");
  await room.undo.click();
  await room.undo.click();
  await expect(room.total).toHaveText("65.0 m²");
  await room.undo.click();
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("undoing in a chain takes the last wall away and keeps the tool", async ({ page }) => {
  const room = await open(page, "Blank");
  await room.wall.click();
  await room.click(1_000, 1_000);
  await room.click(5_000, 1_000);
  await room.click(5_000, 4_000);
  await page.keyboard.press("ControlOrMeta+z");
  expect(await room.walls()).toHaveLength(1);
  await expect(room.wall).toHaveAttribute("aria-pressed", "true");
  await expect(room.chip).toHaveCount(0);
});

test("a free end dropped on a wall is attached to it", async ({ page }) => {
  const room = await open(page);
  await page.getByRole("button", { name: "Partition" }).click();
  await room.click(4_000, -150);
  await room.click(4_000, 5_000);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(room.areas).toHaveCount(1);
  await room.click(4_000, 2_500);
  await expect(room.handles).toHaveCount(2);
  const handles = await Promise.all([centreOf(room.handles.first()), centreOf(room.handles.last())]);
  const free = handles.reduce((a, b) => (a.y > b.y ? a : b));
  await page.mouse.move(free.x, free.y);
  await page.mouse.down();
  await room.move(4_050, 8_100);
  await expect(room.areas).toHaveCount(2);
  await room.drop();
  await expect(room.areas).toHaveCount(2);
  room.expectNoSurprise();
});
