// The acceptance scenarios of story 2, with real clicks and typing.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

const THIN_SPACE = "\u202f";

async function open(page: Page) {
  const room = await openRoom(page);
  const field = page.getByRole("form", { name: "Size" });
  return {
    ...room,
    field,
    length: field.getByRole("textbox"),
    apply: field.getByRole("button", { name: "Apply" }),
    side: (name: string) => field.getByRole("radio", { name }),
    keep: field.getByRole("checkbox", { name: "Keep the angles" }),
    error: field.getByRole("alert"),
    click: async (text: string, which = 0) => {
      const size = page.locator(".size text").filter({ hasText: text }).nth(which);
      const { x, y } = await centreOf(size);
      await page.mouse.click(x, y);
      await expect(field).toBeVisible();
    },
  };
}

const INSIDE_WIDTH = `1${THIN_SPACE}000 cm`;

test("1 and 2. every wall shows its sizes, and selecting one highlights all of its own", async ({ page }) => {
  const room = await open(page);
  await expect(page.locator(".size")).toHaveCount(6);
  await expect(page.locator(".size.selected")).toHaveCount(0);
  await room.grab(5_000, -150);
  await room.drop();
  await expect(page.locator(".size.selected text")).toHaveText([INSIDE_WIDTH, `1${THIN_SPACE}060 cm`]);
});

test("3. typing 850 moves the right wall while typing, and the angles don't change", async ({ page }) => {
  const room = await open(page);
  await room.click(INSIDE_WIDTH);
  await expect(room.length).toBeFocused();
  await expect(room.length).toHaveValue("1000");
  await expect(room.side("Right")).toBeChecked();
  await expect(room.keep).toBeChecked();
  // The whole length is selected, so typing replaces it.
  await page.keyboard.type("850");
  await expect(room.total).toHaveText("68.0 m²");
  await expect(room.undo).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(room.field).toHaveCount(0);
  await expect(room.total).toHaveText("68.0 m²");
  expect((await room.walls()).join()).toContain("M8800 -300L8500 0L8500 8000L8800 8300Z");
  await room.undo.click();
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("4. the other side or both sides move instead", async ({ page }) => {
  const room = await open(page);
  await room.click(INSIDE_WIDTH);
  await page.keyboard.type("850");
  await room.side("Left").click();
  expect((await room.walls()).join()).toContain("L1500 8000L1500 0L");
  expect((await room.walls()).join()).toContain("L10000 0L10000 8000L");
  await room.side("Both").click();
  expect((await room.walls()).join()).toContain("L750 8000L750 0L");
  await room.apply.click();
  await expect(room.total).toHaveText("68.0 m²");
  await room.click("800 cm");
  await expect(room.side("Down")).toBeChecked();
  await expect(room.side("Up")).toBeVisible();
});

test("5. without Keep the angles, only the end of that wall moves", async ({ page }) => {
  const room = await open(page);
  await room.click(INSIDE_WIDTH);
  await page.keyboard.type("850");
  await room.keep.click();
  await expect(room.total).toHaveText("74.0 m²");
  await room.apply.click();
  await expect(room.total).toHaveText("74.0 m²");
  expect(await room.sizes()).toContain("850 cm");
  expect(await room.sizes()).toContain("1000 cm");
});

test("6. a length that isn't possible says why and can't be applied", async ({ page }) => {
  const room = await open(page);
  const before = await room.walls();
  await room.click(INSIDE_WIDTH);
  await page.keyboard.type("5");
  await expect(room.error).toHaveText("Too short.");
  await expect(room.apply).toBeDisabled();
  expect(await room.walls()).toEqual(before);
  await page.keyboard.press("Enter");
  await expect(room.field).toBeVisible();
  await page.keyboard.type("00");
  await expect(room.error).toHaveCount(0);
  await expect(room.total).toHaveText("40.0 m²");
  room.expectNoSurprise();
});

test("commas, points and spaces are understood, and Escape leaves the plan as it was", async ({ page }) => {
  const room = await open(page);
  const before = await room.walls();
  await room.click(INSIDE_WIDTH);
  await page.keyboard.type("1 250,5");
  await expect(room.total).toHaveText("100.0 m²");
  expect((await room.walls()).join()).toContain("L12505 0L12505 8000L");
  await page.keyboard.press("Escape");
  await expect(room.field).toHaveCount(0);
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
});

test("undo in the field belongs to the text, and clicking elsewhere closes without applying", async ({ page }) => {
  const room = await open(page);
  await room.grab(-150, 3_000);
  await room.move(850, 3_000);
  await room.drop();
  await expect(room.total).toHaveText("72.0 m²");
  await room.click("900 cm");
  await page.keyboard.type("700");
  await expect(room.total).toHaveText("56.0 m²");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.field).toBeVisible();
  await room.grab(5_000, 2_000);
  await room.drop();
  await expect(room.field).toHaveCount(0);
  await expect(room.total).toHaveText("72.0 m²");
});

test("the Sizes button leaves only those of the selected wall", async ({ page }) => {
  const room = await open(page);
  await page.getByRole("button", { name: "Sizes" }).click();
  await expect(page.locator(".size")).toHaveCount(0);
  await room.grab(5_000, -150);
  await room.drop();
  await expect(page.locator(".size")).toHaveCount(2);
  await page.getByRole("button", { name: "Sizes" }).click();
  await expect(page.locator(".size")).toHaveCount(7);
});

test("the field stays inside a small window, clear of the bars", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  const room = await open(page);
  for (const [text, which] of [["860 cm", 0], ["860 cm", 1], [`1${THIN_SPACE}060 cm`, 0], [`1${THIN_SPACE}060 cm`, 1]] as const) {
    await room.click(text, which);
    await page.keyboard.type("5");
    await expect(room.error).toBeVisible();
    const box = await room.field.boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual(70);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(620);
    expect(box?.x).toBeGreaterThanOrEqual(106);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(900);
    await page.keyboard.press("Escape");
  }
});
