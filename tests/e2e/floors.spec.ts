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
  // The floor, and its settings.
  await expect(room.list.locator(".floor-row")).toHaveText([/^Ground floor/, "Settings of Ground floor"]);
  await expect(room.list.locator(".floor-row").first()).toBeFocused();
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

// Lining up with the floor below.

/** Draws a wall with two clicks, and leaves the tool. */
async function draw(page: Page, room: Awaited<ReturnType<typeof open>>, tool: RegExp, from: readonly [number, number], to: readonly [number, number]) {
  if (!(await page.locator(".panel").count())) await room.button("Build").click();
  await room.button(tool).click();
  await room.click(...from);
  await room.click(...to);
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
}

const PARTITION = /^Partition/;

test("lining up 1. the floor below is faded: its walls and openings, without furniture, sizes or names", async ({ page }) => {
  const room = await open(page);
  await furnish(page, room);
  await expect(page.locator(".other-floor")).toHaveCount(0);
  await room.add("above", "Blank");
  await expect(page.locator(".faded-wall")).toHaveCount(1);
  await expect(page.locator(".faded-opening")).toHaveCount(1);
  await expect(page.locator(".piece, .size, .room, .wall, .opening")).toHaveCount(0);
  await expect(page.locator(".floor-tag").first()).toHaveText("Ground floor");
  // From the ground floor, a whole floor is never shown.
  await room.show("Ground floor");
  await expect(page.locator(".faded-wall, .faded-opening")).toHaveCount(0);
  room.expectNoSurprise();
});

test("lining up 2. with Snap, a partition drawn near one of the floor below lands above it, attached to nothing there", async ({ page }) => {
  const room = await open(page);
  await draw(page, room, PARTITION, [4_000, 0], [4_000, 8_000]);
  const below = (await room.walls()).find((wall) => !/^w[1-4] /.test(wall));
  await room.add("above", "Same outside walls");
  await room.button("Build").click();
  await room.button(PARTITION).click();
  await room.move(4_060, 0);
  await expect(room.guides.first()).toBeAttached();
  for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
  await draw(page, room, PARTITION, [4_060, 0], [4_060, 8_000]);
  const above = (await room.walls()).find((wall) => !/^w[1-4] /.test(wall));
  const points = (wall: string | undefined) => wall?.replace(/^\S+ /, "");
  expect(points(above)).toBeDefined();
  expect(points(above)).toBe(points(below));
  // Moving the one below leaves it alone.
  await room.show("Ground floor");
  await room.drag([4_000, 5_000], [5_000, 5_000]);
  await room.show("Floor 1");
  expect((await room.walls()).find((wall) => !/^w[1-4] /.test(wall))).toBe(above);
});

test("lining up 3. a click or a drag on the faded floor does nothing to it", async ({ page }) => {
  const room = await open(page);
  await draw(page, room, PARTITION, [4_000, 0], [4_000, 8_000]);
  await room.add("above", "Same outside walls");
  const faded = page.locator(".faded-wall");
  const before = await faded.getAttribute("d");
  const label = await room.undo.getAttribute("aria-label");
  await room.click(4_000, 3_000);
  await expect(room.selected).toHaveCount(0);
  await room.drag([4_000, 3_000], [6_000, 3_000]);
  await expect(room.undo).toHaveAttribute("aria-label", label ?? "");
  await room.show("Ground floor");
  await room.show("Floor 1");
  expect(await faded.getAttribute("d")).toBe(before);
});

test("lining up 4. hidden floors are neither drawn nor attract, and hiding them is no step", async ({ page }) => {
  const room = await open(page);
  await draw(page, room, PARTITION, [4_000, 0], [4_000, 8_000]);
  await room.add("above", "Same outside walls");
  const label = await room.undo.getAttribute("aria-label");
  await room.name.click();
  await room.list.getByRole("checkbox", { name: "Show Ground floor faded" }).uncheck();
  await page.keyboard.press("Escape");
  await expect(page.locator(".other-floor")).toHaveCount(0);
  await expect(room.undo).toHaveAttribute("aria-label", label ?? "");
  await draw(page, room, PARTITION, [4_060, 0], [4_060, 8_000]);
  await room.name.click();
  await room.list.getByRole("checkbox", { name: "Show Ground floor faded" }).check();
  await page.keyboard.press("Escape");
  const own = await page.locator(".wall-grip:not([data-id=w1], [data-id=w2], [data-id=w3], [data-id=w4])").getAttribute("d");
  expect(own).not.toBeNull();
  expect(await page.locator(".faded-wall").getAttribute("d")).not.toBe(own);
  // On the ground floor, the same switch is about what differs.
  await room.show("Ground floor");
  await room.name.click();
  await expect(room.list.getByRole("checkbox", { name: "Show where other floors differ" })).toBeChecked();
});

test("lining up 5. outside walls that line up look like one wall, without a name", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  const none = page.locator(".faded-wall, .floor-tag, .size.gap");
  await expect(none).toHaveCount(0);
  await room.click(5_000, -150);
  await expect(none).toHaveCount(0);
  await room.show("Ground floor");
  await expect(none).toHaveCount(0);
});

test("lining up 6. an outside wall dragged 50 cm outwards shows that of the other floor, with its name and the distance", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await room.show("Ground floor");
  const gap = page.locator(".size.gap text");
  const tag = page.locator(".floor-tag");
  await room.grab(10_150, 6_500);
  await room.move(10_650, 6_500);
  await expect(gap).toHaveText("50 cm");
  await expect(tag).toHaveText("Floor 1");
  await expect(page.locator(".faded-wall")).toHaveCount(1);
  await room.drop();
  await expect(gap).toHaveText("50 cm");
  await expect(page.getByRole("toolbar", { name: "Selected wall" })).toHaveAccessibleDescription("Floor 1 is 50 cm further in.");
  // The names of rooms and the floor don't cover each other.
  const [name, label] = [await page.locator(".room text").first().boundingBox(), await tag.boundingBox()];
  expect(name && label && (name.x + name.width < label.x || label.x + label.width < name.x || name.y + name.height < label.y || label.y + label.height < name.y)).toBe(true);
  await room.show("Floor 1");
  await expect(room.total).toHaveText("80.0 m²");
  await expect(tag).toHaveText("Ground floor");
  await room.show("Ground floor");
  await room.drag([10_650, 6_500], [10_150, 6_500]);
  await expect(page.locator(".faded-wall, .floor-tag, .size.gap")).toHaveCount(0);
  room.expectNoSurprise();
});

test("a smaller floor lines up over a part of a wall, and only the rest of it is shown", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await room.drag([10_150, 6_500], [6_150, 6_500]);
  await expect(room.total).toHaveText("48.0 m²");
  const faded = await page.locator(".faded-wall").boundingBox();
  const own = await page.locator(".wall[d]").evaluateAll((walls) => Math.max(...walls.map((wall) => wall.getBoundingClientRect().right)));
  // From the end of its own walls to the right, and nothing of the ground floor on the left.
  expect(Math.abs((faded?.x ?? 0) - own)).toBeLessThan(2);
  await expect(page.locator(".size.gap text")).toHaveText(/^400.cm$/);
});

/** Opens the settings of the shown floor from the list. */
async function openSettings(page: Page, room: Awaited<ReturnType<typeof open>>) {
  await room.name.click();
  await room.list.getByRole("button", { name: /^Settings of / }).click();
  const panel = page.getByRole("complementary", { name: "Floor", exact: true });
  await expect(panel).toBeVisible();
  const field = (name: string | RegExp) => panel.getByRole("textbox", { name });
  const type = async (name: string | RegExp, text: string) => {
    await field(name).fill(text);
    await page.keyboard.press("Enter");
  };
  return { panel, field, type, lies: panel.locator(".lies b"), remove: panel.getByRole("button", { name: "Delete this floor" }) };
}

test("settings 1. a floor has a name, a ceiling height, a thickness and the height at which it lies", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  const { panel, field, type, lies } = await openSettings(page, room);
  await expect(field("Name")).toHaveAttribute("placeholder", "Floor 1");
  await expect(field("Ceiling height in centimetres")).toHaveValue("250");
  await expect(field("Thickness up to a floor above in centimetres")).toHaveValue("20");
  await expect(lies).toHaveText("270 cm above the ground floor");
  await expectNames(page, ".panel");
  await type("Name", "Attic");
  await expect(room.name).toHaveText("Attic");
  await type("Name", "");
  await expect(room.name).toHaveText("Floor 1");
  // A value that isn't possible says why, and leaving the field brings the old one back.
  await field("Ceiling height in centimetres").fill("90");
  await expect(panel.getByRole("alert")).toHaveText("From 100 to 1\u202f000 cm.");
  await field("Name").focus();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(field("Ceiling height in centimetres")).toHaveValue("250");
  // The settings stay, and are about the floor that is shown.
  await room.show("Ground floor");
  await expect(lies).toHaveText("0 cm, the ground floor");
  await expect(field("Thickness up to Floor 1 in centimetres")).toHaveValue("20");
  await room.add("below", "Blank");
  await field("Ceiling height in centimetres").fill("190");
  await expect(lies).toHaveText("210 cm below the ground floor");
  await page.keyboard.press("Escape");
  await expect(lies).toHaveText("270 cm below the ground floor");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  room.expectNoSurprise();
});

test("settings 2. a ceiling that is 10 cm higher lifts the floors above, and changes no plan", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await room.add("above", "Same outside walls");
  const walls = await room.walls();
  const { type, lies } = await openSettings(page, room);
  await expect(lies).toHaveText("540 cm above the ground floor");
  await room.show("Ground floor");
  await type("Ceiling height in centimetres", "260");
  await room.show("Floor 2");
  await expect(lies).toHaveText("550 cm above the ground floor");
  expect(await room.walls()).toEqual(walls);
  // The step was on another floor, which is shown again.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.name).toHaveText("Ground floor");
  await room.show("Floor 2");
  await expect(lies).toHaveText("540 cm above the ground floor");
});

test("settings 3. a floor is deleted without a question, and the message takes it back with everything on it", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  await furnish(page, room);
  await room.add("above", "Same outside walls");
  await room.show("Floor 1");
  const before = [await room.walls(), await room.signs()];
  const { panel, remove } = await openSettings(page, room);
  const message = page.locator(".news");
  await remove.click();
  await expect(message).toContainText("Floor 1 deleted");
  await expect(panel).toHaveCount(0);
  await expect(room.name).toHaveText("Ground floor");
  await room.name.click();
  await expect(room.list.locator(".floor-row").filter({ hasText: "m²" })).toHaveCount(2);
  await page.keyboard.press("Escape");
  await message.getByRole("button", { name: "Undo" }).click();
  await expect(message).toBeEmpty();
  await expect(room.name).toHaveText("Floor 1");
  await expect(room.pieces).toHaveCount(1);
  expect([await room.walls(), await room.signs()]).toEqual(before);
  // Another step takes the offer away, because Undo would be about that one.
  await openSettings(page, room);
  await remove.click();
  await expect(message).toContainText("Floor 1 deleted");
  await room.drag([10_150, 4_000], [11_150, 4_000]);
  await expect(message).toBeEmpty();
  room.expectNoSurprise();
});

test("settings 3. the message lets clicks through to the plan, except on its button", async ({ page }) => {
  const room = await open(page);
  await room.add("above", "Same outside walls");
  const { remove } = await openSettings(page, room);
  await remove.click();
  const under = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const { left, top, height } = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(left + 4, top + height / 2));
    });
  expect(await under(".news")).toBe(false);
  expect(await under(".news button")).toBe(true);
});

test("settings 4. the only floor can't be deleted, and the settings say why", async ({ page }) => {
  const room = await open(page);
  const { remove } = await openSettings(page, room);
  await expect(remove).toBeDisabled();
  await expect(remove).toHaveAccessibleDescription("A home needs at least one floor.");
  await expect(room.name).toHaveText("Ground floor");
});

test("settings 5. everything on a selected wall stays in reach while the settings of the floor are used", async ({ page }) => {
  const room = await open(page);
  const { panel, field } = await openSettings(page, room);
  await room.click(5_000, -150);
  await expect(panel).toBeVisible();
  await field("Ceiling height in centimetres").fill("240");
  await expect(page.getByRole("toolbar", { name: "Selected wall" })).toBeVisible();
  await expect(room.handles).not.toHaveCount(0);
});
