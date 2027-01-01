// The acceptance scenarios of floors, with real pointer gestures on the built page.
import { type Page, expect, test } from "@playwright/test";
import { openRoom } from "./plan-on-screen";
import { expectNames, outOfReach } from "./whole-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const name = page.locator(".floor-name");
  const list = page.getByRole("dialog", { name: "Floors of this home" });
  /** With two clicks. */
  const show = async (floor: string) => {
    await name.click();
    await list.locator(".floor-row").filter({ hasText: floor }).click();
    await expect(name).toHaveAttribute("aria-label", `Floor: ${floor}`);
  };
  const add = async (where: "above" | "below", walls: "Same outside walls" | "Blank") => {
    await name.click();
    await list.getByRole("group", { name: `Add ${where}` }).getByRole("button", { name: walls }).click();
    await expect(list).toHaveCount(0);
  };
  const drag = async (from: readonly [number, number], to: readonly [number, number]) => {
    await room.grab(...from);
    await room.move(...to);
    await room.drop();
  };
  return { ...room, button, name, list, show, add, drag, unsaved: page.getByRole("img", { name: "Unsaved changes" }), pieces: page.locator(".piece"), openings: page.locator(".opening") };
}

/** A partition from top to bottom at 4 m, a door, and a piece of furniture. */
async function furnish(page: Page, room: Awaited<ReturnType<typeof open>>) {
  await room.button("Build").click();
  await room.button(/^Partition/).click();
  await room.click(4_000, 0);
  await room.click(4_000, 8_000);
  await page.keyboard.press("Escape");
  await room.place("Door", 7_000, 8_150);
  await room.button("Furnish").click();
  await room.button("Living room").click();
  await page.locator(".kind").getByRole("button").first().click();
  await room.move(7_000, 4_000);
  await room.click(7_000, 4_000);
  await expect(room.pieces).toHaveCount(1);
  await expect(room.openings).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}

test("floors 1. a new project has one floor, called Ground floor, and nothing else is new", async ({ page }) => {
  const room = await open(page);
  await expect(room.name).toHaveText("Ground floor");
  await expect(room.total).toHaveText("80.0 m²");
  await room.name.click();
  await expect(room.list.locator(".floor-row")).toHaveCount(1);
  await expect(room.list.locator(".floor-row")).toBeFocused();
  await expect(room.list.getByText("Whole home")).toHaveCount(0);
  room.expectNoSurprise();
});

test("floors 1. with one floor, drawing takes no more actions than before", async ({ page }) => {
  const room = await open(page);
  await room.drag([10_150, 4_000], [11_150, 4_000]);
  await expect(room.total).toHaveText("88.0 m²");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.button(/^Redo: [^,]+$/)).toBeVisible();
});

test("floors 2. one above with the same outside walls has only those, in the same place", async ({ page }) => {
  const room = await open(page);
  await room.grab(-150, 4_000);
  await room.drop();
  await room.button("Lock in place").click();
  await page.keyboard.press("Escape");
  const walls = await room.walls();
  await furnish(page, room);
  await room.add("above", "Same outside walls");
  await expect(room.name).toHaveText("Floor 1");
  await expect(room.pieces).toHaveCount(0);
  await expect(room.openings).toHaveCount(0);
  expect(await room.walls()).toEqual(walls);
  await expect(page.locator(".lock")).toHaveCount(0);
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.unsaved).toHaveCount(1);
  room.expectNoSurprise();
});

test("floors 3. a wall moved on one floor leaves the other as it was, both ways", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await room.drag([10_150, 4_000], [11_150, 4_000]);
  await expect(room.total).toHaveText("88.0 m²");
  await room.show("Ground floor");
  await expect(room.total).toHaveText("80.0 m²");
  await room.drag([-150, 4_000], [850, 4_000]);
  await expect(room.total).toHaveText("72.0 m²");
  await room.show("Floor 1");
  await expect(room.total).toHaveText("88.0 m²");
  await room.name.click();
  await expect(room.list.locator(".floor-row small")).toHaveText(["88.0 m²", "72.0 m²"]);
  await expect(room.list.locator(".sum b")).toHaveText("160.0 m²");
});

test("floors 4. a blank one below is called Basement, and is shown", async ({ page }) => {
  const room = await open(page);
  await room.add("below", "Blank");
  await expect(room.name).toHaveText("Basement");
  await expect(page.locator(".wall")).toHaveCount(0);
  await expect(room.total).toHaveText("0.0 m²");
  // There is nothing to copy from it, and the list says so.
  await room.name.click();
  await expect(room.list.getByText("Basement has no closed room, so there are no outside walls to copy.")).toBeVisible();
  await expect(room.list.getByRole("group", { name: "Add below" }).getByRole("button", { name: "Same outside walls" })).toBeDisabled();
});

test("floors 5. another floor is shown with two clicks, at the same zoom and place, and that is no step", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await page.getByRole("button", { name: "Zoom in" }).click();
  const walls = await room.walls();
  const label = await room.undo.getAttribute("aria-label");
  await room.click(5_000, -150);
  await room.show("Ground floor");
  await expect(room.selected).toHaveCount(0);
  expect(await room.walls()).toEqual(walls);
  await expect(room.undo).toHaveAttribute("aria-label", (label ?? "").replace("Add floor", "Add floor, on Floor 1"));
  await expect(page.locator(".top-bar [role=status]")).toHaveText("Ground floor");
  // Undoing shows the floor that it is about. It is gone then, so that is the one below.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.name).toHaveText("Ground floor");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(room.name).toHaveText("Floor 1");
  room.expectNoSurprise();
});

test("the keyboard opens the list, goes through it and closes it, and nothing else reacts", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await expect(room.name).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(room.list.locator("[aria-current]")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(room.list.locator(".floor-row").nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(room.name).toHaveText("Ground floor");
  await expect(room.name).toBeFocused();
  // Escape closes the list only: the wall stays selected.
  await room.click(5_000, -150);
  await room.name.click();
  await page.keyboard.press("Escape");
  await expect(room.list).toHaveCount(0);
  await expect(room.selected).toHaveCount(1);
});

test("a tool or a gesture ends when the list opens", async ({ page }) => {
  const room = await open(page);
  await room.button("Build").click();
  await room.button(/^Wall(?! settings)/).click();
  await room.click(3_000, 3_000);
  await room.name.click();
  await expect(room.button(/^Wall(?! settings)/)).toHaveAttribute("aria-pressed", "false");
});

for (const width of [1_280, 760]) {
  test(`in a window of ${width} pixels, the list and the top bar fit, with names`, async ({ page }) => {
    await page.setViewportSize({ width, height: 600 });
    const room = await open(page);
    for (let i = 0; i < 9; i++) await room.add("above", "Blank");
    await room.show("Ground floor");
    expect(await outOfReach(page)).toEqual([]);
    await room.name.click();
    const box = await room.list.boundingBox();
    expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= width && (box?.y ?? 0) + (box?.height ?? 0) <= 600).toBe(true);
    await expectNames(page);
    await room.list.getByRole("group", { name: "Add below" }).getByRole("button", { name: "Blank" }).click();
    await expect(room.name).toHaveText("Basement");
  });
}

test("a home has 20 floors at most, and the list says so", async ({ page }) => {
  const room = await open(page);
  for (let i = 0; i < 19; i++) await room.add("above", "Blank");
  await room.name.click();
  await expect(room.list.getByText("A home can have 20 floors at most.")).toBeVisible();
  await expect(room.list.getByRole("group")).toHaveCount(0);
});
