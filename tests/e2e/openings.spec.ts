// The acceptance scenarios of doors and windows, with real pointer gestures.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  return {
    ...room,
    button,
    openings: page.locator(".opening"),
    chosen: page.locator(".opening.selected"),
    leaf: page.locator(".opening .leaf"),
    /** Its distance to one neighbour, its width, and its distance to the other, in centimetres. */
    marks: async () => (await page.locator(".opening-size text").allTextContents()).map((text) => Number.parseFloat(text.replace("\u202f", ""))),
    hint: page.locator(".hint"),
    toolbar: page.getByRole("toolbar", { name: /^Selected (door|window|opening)$/ }),
  };
}

const INSIDE_TOP = 100;
const IN_TOP = -150;

test("1. pointing at a wall shows a door of 90 cm, with its distance to each neighbour", async ({ page }) => {
  const room = await open(page);
  await room.take("Door");
  await expect(room.tool("Door")).toHaveAttribute("aria-pressed", "true");
  await room.move(3_000, INSIDE_TOP);
  await expect(room.chosen).toHaveCount(1);
  await expect(room.hint).toHaveText("Click to place. Esc to cancel");
  const [before = 0, width, after = 0] = await room.marks();
  expect(width).toBe(90);
  expect(before + after).toBe(910);
  // The pointer lands on a pixel, not exactly on 300 cm.
  expect(Math.abs(before - 255)).toBeLessThan(3);
  // Nothing has changed yet.
  await expect(room.undo).toBeDisabled();
});

test("2. the door opens to the pointer, with its hinges by the nearest neighbour", async ({ page }) => {
  const room = await open(page);
  await room.take("Door");
  const floor = await page.locator(".floor").boundingBox();
  const topWall = floor?.y ?? 0;
  /** Which side of the door's middle its leaf is on, and whether it is under the wall. */
  const swing = async () => {
    const [leaf, hole] = [await room.leaf.boundingBox(), await page.locator(".opening .hole").boundingBox()];
    if (!leaf || !hole) throw new Error("There is no door.");
    return { atLeft: leaf.x + leaf.width / 2 < hole.x + hole.width / 2, isInside: leaf.y + leaf.height / 2 > topWall };
  };
  await room.move(2_000, INSIDE_TOP);
  expect(await swing()).toEqual({ atLeft: true, isInside: true });
  await room.move(2_000, -400);
  expect(await swing()).toEqual({ atLeft: true, isInside: false });
  await room.move(8_000, -400);
  expect(await swing()).toEqual({ atLeft: false, isInside: false });
  await room.move(8_000, INSIDE_TOP);
  expect(await swing()).toEqual({ atLeft: false, isInside: true });
});

test("3. a click places it, selects it and ends the tool, and one undo removes it", async ({ page }) => {
  const room = await open(page);
  for (const [name, x] of [["Door", 2_000], ["Window", 5_000], ["Opening", 8_000]] as const) {
    await room.place(name, x, INSIDE_TOP);
    await expect(room.tool(name)).toHaveAttribute("aria-pressed", "false");
    await expect(room.hint).toHaveCount(0);
    await expect(room.chosen).toHaveCount(1);
    await expect(page.getByRole("toolbar", { name: `Selected ${name.toLowerCase()}` })).toBeVisible();
  }
  await expect(room.openings).toHaveCount(3);
  await expect(room.total).toHaveText("80.0 m²");
  for (const left of [2, 1, 0]) {
    await room.undo.click();
    await expect(room.openings).toHaveCount(left);
  }
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("4. away from walls, it asks for a wall and a click adds nothing", async ({ page }) => {
  const room = await open(page);
  await room.take("Door");
  await room.click(5_000, 4_000);
  await expect(room.hint).toHaveText("Point at a wall");
  await expect(room.openings).toHaveCount(0);
  await expect(room.undo).toBeDisabled();
  // Still there for the next try.
  await expect(room.tool("Door")).toHaveAttribute("aria-pressed", "true");
});

test("5. on a wall without space, it says so and a click adds nothing", async ({ page }) => {
  const room = await open(page);
  await room.button("Build").click();
  await page.getByRole("button", { name: "Partition" }).click();
  // Between two partitions, 60 cm of the first one's length.
  await room.click(4_000, 4_000);
  await room.click(4_600, 4_000);
  for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
  for (const [name, reason] of [["Door", "a door"], ["Window", "a window"], ["Opening", "an opening"]] as const) {
    await room.tool(name).click();
    await room.move(4_300, 4_000);
    await room.click(4_300, 4_000);
    await expect(room.reason).toHaveText(`No space for ${reason} here`);
    await expect(room.openings).toHaveCount(0);
  }
  room.expectNoSurprise();
});

test("6. Escape ends the tool and changes nothing", async ({ page }) => {
  const room = await open(page);
  const before = await room.walls();
  await room.take("Window");
  await room.move(3_000, IN_TOP);
  await expect(room.openings).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(room.openings).toHaveCount(0);
  await expect(room.hint).toHaveCount(0);
  await expect(room.tool("Window")).toHaveAttribute("aria-pressed", "false");
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
});

for (const [way, remove] of [
  ["the button", (page: Page) => page.getByRole("button", { name: "Delete", exact: true }).click()],
  ["the keyboard", (page: Page) => page.keyboard.press("Delete")],
] as const) {
  test(`7. ${way} deletes the selected opening without a question, and one undo brings it back`, async ({ page }) => {
    const room = await open(page);
    await room.place("Window", 3_000, IN_TOP);
    await room.click(5_000, 4_000);
    await expect(room.chosen).toHaveCount(0);
    await room.click(3_000, IN_TOP);
    await expect(room.chosen).toHaveCount(1);
    await expect(room.selected).toHaveCount(0);
    await remove(page);
    await expect(room.openings).toHaveCount(0);
    await expect(room.toolbar).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await room.undo.click();
    await expect(room.openings).toHaveCount(1);
    room.expectNoSurprise();
  });
}

test("moving 1 and 2. dragging a door slides it, updates its distances, and stops it at the middle and the corner", async ({ page }) => {
  const room = await open(page);
  await room.place("Door", 2_000, INSIDE_TOP);
  const walls = await room.walls();
  await room.grab(2_000, IN_TOP);
  await room.move(3_500, IN_TOP);
  const [before = 0, width, after = 0] = await room.marks();
  expect(width).toBe(90);
  expect(before + after).toBe(910);
  expect(Math.abs(before - 305)).toBeLessThan(4);
  // Only its sizes while it moves.
  await expect(room.toolbar).toHaveCount(0);
  await room.move(5_050, IN_TOP);
  expect(await room.marks()).toEqual([455, 90, 455]);
  await expect(room.guides).toHaveCount(1);
  // Far beyond the corner, and still in the wall.
  await room.move(10_200, IN_TOP);
  expect(await room.marks()).toEqual([910, 90]);
  await room.drop();
  await expect(room.toolbar).toBeVisible();
  await expect(room.guides).toHaveCount(0);
  expect(await room.walls()).toEqual(walls);
  await room.undo.click();
  expect((await room.marks())[1]).toBe(90);
  room.expectNoSurprise();
});

test("moving 3. a door moves to another wall, and opens towards the pointer", async ({ page }) => {
  const room = await open(page);
  await room.place("Door", 3_000, -400);
  await room.grab(3_000, IN_TOP);
  await room.move(6_000, 4_000);
  // Away from every wall, it stays in its own.
  expect((await room.marks()).reduce((sum, size) => sum + size, 0)).toBe(1_000);
  await room.move(9_900, 4_000);
  expect((await room.marks()).reduce((sum, size) => sum + size, 0)).toBe(800);
  const [leaf, floor] = [await room.leaf.boundingBox(), await page.locator(".floor").boundingBox()];
  expect(leaf && floor && leaf.x + leaf.width <= floor.x + floor.width + 3).toBe(true);
  await room.drop();
  await expect(room.openings).toHaveCount(1);
  await room.undo.click();
  await room.undo.click();
  await expect(room.undo).toBeDisabled();
});

test("moving 4. a door goes past a window", async ({ page }) => {
  const room = await open(page);
  await room.place("Window", 5_000, IN_TOP);
  await room.place("Door", 3_000, INSIDE_TOP);
  await room.grab(3_000, IN_TOP);
  await room.move(4_800, IN_TOP);
  expect(await room.marks()).toEqual([350, 90]);
  await room.move(5_300, IN_TOP);
  expect(await room.marks()).toEqual([90, 350]);
  await room.move(7_000, IN_TOP);
  expect((await room.marks())[0]).toBeGreaterThan(80);
  await room.drop();
  await expect(room.openings).toHaveCount(2);
  room.expectNoSurprise();
});

test("moving 5. each handle changes the width, leaves the other edge, and stops at 30 cm and at the neighbour", async ({ page }) => {
  const room = await open(page);
  await room.place("Window", 3_000, INSIDE_TOP);
  await expect(room.handles).toHaveCount(2);
  const [before = 0] = await room.marks();
  const drag = async (handle: number, x: number) => {
    const { x: left, y } = await centreOf(room.handles.nth(handle));
    await page.mouse.move(left, y);
    await page.mouse.down();
    await room.move(x, IN_TOP);
    const marks = await room.marks();
    await room.drop();
    return marks;
  };
  const [stays, width = 0] = await drag(1, 5_000);
  expect(stays).toBe(before);
  expect(Math.abs(before + width - 500)).toBeLessThan(4);
  expect((await drag(1, 500)).slice(0, 2)).toEqual([before, 30]);
  expect(await drag(0, -3_000)).toEqual([before + 30, 1_000 - before - 30]);
  for (let i = 0; i < 3; i++) await room.undo.click();
  expect((await room.marks()).slice(0, 2)).toEqual([before, 120]);
  room.expectNoSurprise();
});

test("moving 6. Escape, or letting go outside the window, puts everything back", async ({ page }) => {
  const room = await open(page);
  await room.place("Door", 3_000, INSIDE_TOP);
  const before = await room.marks();
  await room.grab(3_000, IN_TOP);
  await room.move(9_900, 4_000);
  await page.keyboard.press("Escape");
  expect(await room.marks()).toEqual(before);
  await room.drop();
  const { x, y } = await centreOf(room.handles.first());
  await page.mouse.move(x, y);
  await page.mouse.down();
  await room.move(1_000, IN_TOP);
  await page.keyboard.press("Escape");
  await room.drop();
  expect(await room.marks()).toEqual(before);
  await room.grab(3_000, IN_TOP);
  await page.mouse.move(-50, 400, { steps: 5 });
  await room.drop();
  expect(await room.marks()).toEqual(before);
  // Only the placement.
  await room.undo.click();
  await expect(room.undo).toBeDisabled();
});

test("a narrow opening can still be held between its handles", async ({ page }) => {
  const room = await open(page);
  await room.place("Door", 3_000, INSIDE_TOP);
  const { x, y } = await centreOf(room.handles.last());
  await page.mouse.move(x, y);
  await page.mouse.down();
  await room.move(1_000, IN_TOP);
  await room.drop();
  const [before = 0, width] = await room.marks();
  expect(width).toBe(30);
  const hole = await centreOf(page.locator(".opening .hole"));
  await page.mouse.move(hole.x, hole.y);
  await page.mouse.down();
  await page.mouse.move(hole.x + 100, hole.y, { steps: 5 });
  await room.drop();
  const [after = 0, same] = await room.marks();
  expect(same).toBe(30);
  expect(after - before).toBeGreaterThan(100);
});

test("the selected opening shows its sizes without the others, and they replace that of the wall on that side", async ({ page }) => {
  const room = await open(page);
  await room.place("Opening", 3_000, INSIDE_TOP);
  // The inside of the top wall gives way, and the equal one below stays.
  const sizes = await room.sizes();
  expect(sizes.filter((size) => size === "1000 cm")).toHaveLength(1);
  expect(sizes.filter((size) => size === "1060 cm")).toHaveLength(2);
  await room.button("Sizes").click();
  await expect(page.locator(".size")).toHaveCount(3);
  expect(await room.marks()).toHaveLength(3);
  // On the bottom wall, the equal one above appears instead of the one that is replaced.
  await room.button("Sizes").click();
  await room.place("Opening", 3_000, 7_900);
  expect((await room.sizes()).filter((size) => size === "1000 cm")).toHaveLength(1);
  // A window opens into the room, so its sizes replace that of the outside.
  await room.place("Window", 7_000, INSIDE_TOP);
  expect((await room.sizes()).filter((size) => size === "1000 cm")).toHaveLength(1);
  expect((await room.sizes()).filter((size) => size === "1060 cm")).toHaveLength(1);
});

test("walls and openings are never selected together", async ({ page }) => {
  const room = await open(page);
  await room.place("Door", 3_000, INSIDE_TOP);
  await room.click(8_000, IN_TOP);
  await expect(room.chosen).toHaveCount(0);
  await expect(room.selected).toHaveCount(1);
  await expect(page.getByRole("toolbar", { name: "Selected wall" })).toBeVisible();
  await room.click(3_000, IN_TOP);
  await expect(room.selected).toHaveCount(0);
  await expect(room.toolbar).toBeVisible();
});

test("the toolbar stays clear of the opening, its sizes, the panel and the bars", async ({ page }) => {
  const room = await open(page);
  for (const [name, x, y] of [
    ["Door", 5_000, 100], ["Door", 5_000, -400], ["Door", 5_000, 7_900], ["Door", 5_000, 8_400],
    ["Door", 100, 4_000], ["Door", -400, 4_000], ["Door", 9_900, 4_000], ["Door", 10_400, 4_000],
    ["Window", 5_000, -150], ["Window", 5_000, 8_150], ["Window", -150, 4_000], ["Window", 10_150, 4_000],
    ["Opening", 5_000, -150], ["Opening", 5_000, 8_150], ["Opening", -150, 4_000], ["Opening", 10_150, 4_000],
  ] as const) {
    await room.place(name, x, y);
    const bar = await room.toolbar.boundingBox();
    if (!bar) throw new Error("There is no toolbar.");
    const others = page.locator(".opening .leaf, .opening .arc, .opening .hole, .opening-size text, .panel, .top-bar, .view-bar, .rail");
    for (const other of await others.all()) {
      const box = await other.boundingBox();
      if (!box) throw new Error("Not on screen.");
      const apart = box.x >= bar.x + bar.width || bar.x >= box.x + box.width || box.y >= bar.y + bar.height || bar.y >= box.y + box.height;
      expect(apart, `${name} at ${x}, ${y}: covers ${await other.getAttribute("class")} ${await other.textContent()}`).toBe(true);
    }
    await page.keyboard.press("Delete");
  }
});

test("next to a corner or another opening, every size can be read", async ({ page }) => {
  const room = await open(page);
  for (const [name, x, y] of [
    ["Door", 550, 100], ["Door", 9_450, 8_400], ["Door", 100, 600], ["Door", 10_400, 7_350],
    ["Window", 700, 100], ["Window", 9_250, 7_900], ["Window", 100, 800], ["Window", 9_900, 7_200],
    ["Opening", 550, 100], ["Opening", 9_400, 7_900], ["Opening", 100, 650], ["Opening", 9_900, 7_350],
  ] as const) {
    await room.place(name, x, y);
    const sizes = await page.locator(".opening-size text").all();
    expect(sizes).toHaveLength(3);
    const boxes = await Promise.all(sizes.map(async (size) => size.boundingBox()));
    const floor = await page.locator(".floor").boundingBox();
    if (!floor) throw new Error("There is no floor.");
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) {
        if (!a || !b) throw new Error("No size.");
        const apart = a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + b.height || b.y >= a.y + a.height;
        expect(apart, `sizes of a ${name} at ${x}, ${y}`).toBe(true);
      }
      // Inside the room, not over the wall at the corner.
      if (!a || name !== "Opening") return;
      expect(a.x).toBeGreaterThanOrEqual(floor.x - 1);
      expect(a.y).toBeGreaterThanOrEqual(floor.y - 1);
      expect(a.x + a.width).toBeLessThanOrEqual(floor.x + floor.width + 1);
      expect(a.y + a.height).toBeLessThanOrEqual(floor.y + floor.height + 1);
    });
    const [bar, last] = [await room.toolbar.boundingBox(), boxes[2]];
    if (!bar || !last) throw new Error("Not on screen.");
    expect(bar.x >= last.x + last.width || last.x >= bar.x + bar.width || bar.y >= last.y + last.height || last.y >= bar.y + bar.height).toBe(true);
    await page.keyboard.press("Delete");
  }
});

test("the words by the pointer never cover a size", async ({ page }) => {
  const room = await open(page);
  for (const name of ["Door", "Window", "Opening"] as const) {
    await room.take(name);
    for (const [x, y] of [[3_000, 100], [3_000, -200], [7_000, 8_200], [7_000, 7_900], [-200, 3_000], [100, 3_000], [10_200, 5_000], [9_900, 5_000], [700, 100], [100, 7_300]] as const) {
      await room.move(x, y);
      await expect(room.openings).toHaveCount(1);
      const hint = await room.hint.boundingBox();
      if (!hint) throw new Error("No words by the pointer.");
      for (const size of await page.locator(".opening-size text").all()) {
        const box = await size.boundingBox();
        if (!box) throw new Error("No size.");
        const apart = box.x >= hint.x + hint.width || hint.x >= box.x + box.width || box.y >= hint.y + hint.height || hint.y >= box.y + box.height;
        expect(apart, `${name}: ${await size.textContent()} with the pointer at ${x}, ${y}`).toBe(true);
      }
    }
    await page.keyboard.press("Escape");
  }
});

test("in a small window, the panel makes room while placing, and comes back", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  const room = await open(page);
  await room.take("Door");
  await expect(page.locator(".panel")).toHaveCount(0);
  await room.move(5_000, IN_TOP);
  await room.click(5_000, IN_TOP);
  await expect(room.openings).toHaveCount(1);
  await expect(page.locator(".panel")).toHaveCount(1);
});

/** The field of a size of the selected opening: 0 and 2 for its distances, 1 for its width. */
async function withField(page: Page) {
  const room = await open(page);
  const field = page.getByRole("form", { name: "Size" });
  return {
    ...room,
    field,
    value: field.getByRole("textbox"),
    side: (name: string) => field.getByRole("radio", { name }),
    error: field.getByRole("alert"),
    apply: field.getByRole("button", { name: "Apply" }),
    clickSize: async (which: 0 | 1 | 2) => {
      const { x, y } = await centreOf(page.locator(".opening-size text").nth(which));
      await page.mouse.click(x, y);
      await expect(field).toBeVisible();
    },
    hole: async () => {
      const box = await page.locator(".opening.selected .hole").boundingBox();
      if (!box) throw new Error("There is no opening.");
      return box;
    },
  };
}

test("typing 1 and 2. clicking the width and typing 140 changes it while typing, on the chosen side", async ({ page }) => {
  const room = await withField(page);
  await room.place("Window", 3_000, IN_TOP);
  const [before = 0, , after = 0] = await room.marks();
  const was = await room.hole();
  await room.clickSize(1);
  await expect(room.value).toBeFocused();
  await expect(room.value).toHaveValue("120");
  await expect(room.side("Both")).toBeChecked();
  await expect(room.field.getByRole("checkbox")).toHaveCount(0);
  await page.keyboard.type("140");
  expect(await room.marks()).toEqual([before - 10, 140, after - 10]);
  await room.side("Right").click();
  expect(await room.marks()).toEqual([before, 140, after - 20]);
  expect((await room.hole()).x).toBeCloseTo(was.x, 1);
  await room.side("Left").click();
  expect(await room.marks()).toEqual([before - 20, 140, after]);
  await room.apply.click();
  await expect(room.field).toHaveCount(0);
  await expect(room.chosen).toHaveCount(1);
  expect(await room.marks()).toEqual([before - 20, 140, after]);
  await room.undo.click();
  expect(await room.marks()).toEqual([before, 120, after]);
  room.expectNoSurprise();
});

test("typing 3. clicking a distance and typing 50 moves the opening there, on every wall", async ({ page }) => {
  const room = await withField(page);
  for (const [x, y] of [[3_000, IN_TOP], [10_150, 3_000], [3_000, 8_150], [-150, 3_000]] as const) {
    await room.place("Door", x, y);
    for (const which of [0, 2] as const) {
      await room.clickSize(which);
      await expect(room.field.getByRole("radio")).toHaveCount(0);
      await page.keyboard.type("50");
      await page.keyboard.press("Enter");
      const marks = await room.marks();
      expect(marks[which]).toBe(50);
      expect(marks[1]).toBe(90);
    }
    await page.keyboard.press("Delete");
  }
});

test("typing 4. a value that doesn't fit says how much there is, and can't be applied", async ({ page }) => {
  const room = await withField(page);
  await room.place("Window", 5_000, IN_TOP);
  const marks = await room.marks();
  await room.clickSize(0);
  await page.keyboard.type("900");
  await expect(room.error).toHaveText("No space. At most 880 cm.");
  expect(await room.marks()).toEqual(marks);
  await expect(room.apply).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(room.field).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(room.field).toHaveCount(0);
  await expect(room.chosen).toHaveCount(1);
  // Clicking elsewhere closes it too, without applying.
  await room.clickSize(1);
  await page.keyboard.type("200");
  await room.click(5_000, 4_000);
  await expect(room.field).toHaveCount(0);
  await room.click(5_000, IN_TOP);
  expect(await room.marks()).toEqual(marks);
});

test("the size field covers neither the opening nor its sizes", async ({ page }) => {
  const room = await withField(page);
  for (const name of ["Door", "Window", "Opening"] as const) {
    for (const [x, y] of [[5_000, 100], [5_000, -200], [5_000, 7_900], [5_000, 8_200], [100, 4_000], [-200, 4_000], [9_900, 4_000], [10_200, 4_000]] as const) {
      await room.place(name, x, y);
      for (const which of [0, 1, 2] as const) {
        await room.clickSize(which);
        const card = await room.field.boundingBox();
        for (const other of [page.locator(".opening.selected .hole"), ...(await page.locator(".opening.selected .leaf, .opening.selected .arc").all()), ...(await page.locator(".opening-size text").all())]) {
          const box = await other.boundingBox();
          if (!box || !card) throw new Error("Not on screen.");
          const apart = box.x >= card.x + card.width || card.x >= box.x + box.width || box.y >= card.y + card.height || card.y >= box.y + box.height;
          expect(apart, `${name} at ${x}, ${y}, size ${which}`).toBe(true);
        }
        await page.keyboard.press("Escape");
      }
      await page.keyboard.press("Delete");
    }
  }
});

/** The toolbar and the settings of the selected opening. */
async function withSettings(page: Page) {
  const room = await open(page);
  const panel = (name: "Door" | "Window" | "Opening") => page.getByRole("complementary", { name });
  const middle = async (selector: string) => {
    const box = await page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`No ${selector}.`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  return {
    ...room,
    panel,
    type: (name: "Single" | "Double" | "Sliding" | "One leaf" | "Two leaves" | "Tilting" | "Fixed") => page.getByRole("radio", { name }),
    field: (name: "Width" | "Height" | "Height above the floor") => page.getByRole("textbox", { name: `${name} in centimetres`, exact: true }),
    error: page.getByRole("alert"),
    /** Where its leaf is from the middle of the opening, in pixels. */
    leafFrom: async () => {
      const [leaf, hole] = [await middle(".opening .leaf"), await middle(".opening .hole")];
      return { x: Math.round(leaf.x - hole.x), y: Math.round(leaf.y - hole.y) };
    },
  };
}

test("settings 1 and 2. the buttons flip the hinges and the side, on a level and an upright wall", async ({ page }) => {
  const room = await withSettings(page);
  for (const [x, y, along, across] of [[5_000, 100, "x", "y"], [10_100, 4_000, "y", "x"]] as const) {
    await room.place("Door", x, y);
    const was = await room.leafFrom();
    await room.button("Hinges on the other side").click();
    const hinged = await room.leafFrom();
    expect(hinged[along]).toBeCloseTo(-was[along], -1);
    expect(hinged[across]).toBe(was[across]);
    await room.button("Open to the other side").click();
    const flipped = await room.leafFrom();
    expect(flipped[along]).toBe(hinged[along]);
    expect(Math.sign(flipped[across])).toBe(-Math.sign(was[across]));
    // The toolbar follows, and never covers the door.
    await expect(room.toolbar).toBeVisible();
    await page.keyboard.press("Delete");
  }
  room.expectNoSurprise();
});

test("settings 1 and 3. each type of door has its sign and its buttons", async ({ page }) => {
  const room = await withSettings(page);
  await room.place("Door", 5_000, 100);
  await room.button("Door settings").click();
  await expect(room.panel("Door")).toBeVisible();
  await expect(room.type("Single")).toBeChecked();
  await expect(room.leaf).toHaveCount(1);
  await room.type("Double").click();
  await expect(room.leaf).toHaveCount(2);
  await expect(page.locator(".opening .arc")).toHaveCount(2);
  await expect(room.button("Hinges on the other side")).toHaveCount(0);
  await expect(room.button("Open to the other side")).toHaveCount(1);
  await room.type("Sliding").click();
  await expect(room.leaf).toHaveCount(1);
  const was = await room.leafFrom();
  await room.button("Slide the other way").click();
  expect((await room.leafFrom()).x).toBeCloseTo(-was.x, -1);
  await room.button("Put it on the other side").click();
  expect(Math.sign((await room.leafFrom()).y)).toBe(-Math.sign(was.y));
  room.expectNoSurprise();
});

test("settings 4. a door takes the usual width of its type, unless it was changed or there is no space", async ({ page }) => {
  const room = await withSettings(page);
  await room.place("Door", 5_000, 100);
  await room.button("Door settings").click();
  await expect(room.field("Width")).toHaveValue("90");
  await room.type("Double").click();
  await expect(room.field("Width")).toHaveValue("140");
  expect((await room.marks())[1]).toBe(140);
  await room.undo.click();
  await expect(room.field("Width")).toHaveValue("90");
  await expect(room.type("Single")).toBeChecked();
  await room.field("Width").fill("100");
  // Leaving the field for a button keeps the value.
  await room.type("Double").click();
  await expect(room.field("Width")).toHaveValue("100");
  await room.button("Close").click();
  await page.keyboard.press("Delete");
  await room.place("Door", 500, 100);
  await room.button("Door settings").click();
  await room.type("Double").click();
  await expect(room.type("Double")).toBeChecked();
  await expect(room.field("Width")).toHaveValue("90");
});

test("settings 5. the sizes of a window, one step each, and none that it doesn't have", async ({ page }) => {
  const room = await withSettings(page);
  await room.place("Window", 5_000, IN_TOP);
  await room.button("Window settings").click();
  for (const [name, was, text] of [["Width", "120", "160"], ["Height", "120", "135,5"], ["Height above the floor", "90", "0"]] as const) {
    await expect(room.field(name)).toHaveValue(was);
    await room.field(name).click();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  }
  expect((await room.marks())[1]).toBe(160);
  await expect(room.field("Height")).toHaveValue("135.5");
  await expect(room.field("Height above the floor")).toHaveValue("0");
  for (let i = 0; i < 3; i++) await room.undo.click();
  await expect(room.field("Width")).toHaveValue("120");
  await expect(room.field("Height above the floor")).toHaveValue("90");
  await room.button("Close").click();
  await page.keyboard.press("Delete");
  await room.place("Opening", 5_000, IN_TOP);
  await room.button("Opening settings").click();
  await expect(room.panel("Opening").getByRole("textbox")).toHaveCount(2);
  await expect(page.getByRole("radio")).toHaveCount(0);
});

test("settings 6. a value that isn't possible says why, and changes nothing", async ({ page }) => {
  const room = await withSettings(page);
  await room.place("Window", 3_000, IN_TOP);
  const marks = await room.marks();
  await room.button("Window settings").click();
  await room.field("Height").fill("5");
  await page.keyboard.press("Enter");
  await expect(room.error).toHaveText("From 30 to 1\u202f000 cm.");
  await room.field("Width").fill("999");
  await expect(room.error).toHaveText(/^No space\. At most \d+ cm\.$/);
  await expect(room.field("Height")).toHaveValue("120");
  await page.keyboard.press("Escape");
  await expect(room.error).toHaveCount(0);
  await expect(room.field("Width")).toHaveValue("120");
  expect(await room.marks()).toEqual(marks);
  // The panel goes on with what is selected next.
  await room.click(5_000, 8_150);
  await expect(page.getByRole("complementary", { name: "Wall" })).toBeVisible();
  await room.click(3_000, IN_TOP);
  await expect(room.panel("Window")).toBeVisible();
});

test("the toolbar and the size field cover no part of any door", async ({ page }) => {
  const room = await withSettings(page);
  await room.place("Door", 5_000, 100);
  await room.button("Door settings").click();
  for (const type of ["Single", "Double", "Sliding"] as const) {
    await room.type(type).click();
    for (let i = 0; i < 2; i++) {
      await room.button(type === "Sliding" ? "Put it on the other side" : "Open to the other side").click();
      for (const card of [room.toolbar, page.getByRole("form", { name: "Size" })]) {
        if (card !== room.toolbar) {
          const { x, y } = await centreOf(page.locator(".opening-size text").nth(1));
          await page.mouse.click(x, y);
        }
        const over = await card.boundingBox();
        for (const part of await page.locator(".opening .hole, .opening .leaf, .opening .arc").all()) {
          const box = await part.boundingBox();
          if (!over || !box) throw new Error("Not on screen.");
          const apart = box.x >= over.x + over.width || over.x >= box.x + box.width || box.y >= over.y + over.height || over.y >= box.y + box.height;
          expect(apart, `${type}, ${i}`).toBe(true);
        }
      }
      await page.getByRole("button", { name: "Cancel" }).click();
    }
  }
});

test.describe("windows, seeing how they open", () => {
  /** The boxes of the leaves, and that of the opening in the wall. */
  const sign = async (page: Page) => {
    const boxes = await Promise.all((await page.locator(".opening .leaf").all()).map(async (leaf) => leaf.boundingBox()));
    const hole = await page.locator(".opening .hole").boundingBox();
    if (!hole || boxes.some((box) => !box)) throw new Error("There is no window.");
    return { leaves: boxes.flatMap((box) => box ?? []), hole };
  };

  test("1 and 2. a new window has two leaves that open into the room, on every wall and from both sides, and one undo removes it", async ({ page }) => {
    const room = await open(page);
    for (const [x, y, across, towards] of [
      [3_000, 100, "y", 1], [3_000, -400, "y", 1], [3_000, 7_900, "y", -1], [3_000, 8_400, "y", -1],
      [100, 3_000, "x", 1], [-400, 3_000, "x", 1], [9_900, 3_000, "x", -1], [10_400, 3_000, "x", -1],
    ] as const) {
      await room.take("Window");
      await room.move(x, y);
      const size = across === "x" ? "width" : "height";
      const { leaves, hole } = await sign(page);
      expect(leaves).toHaveLength(2);
      for (const leaf of leaves) {
        expect(Math.sign(leaf[across] + leaf[size] / 2 - hole[across] - hole[size] / 2), `${x}, ${y}`).toBe(towards);
        // Half of the 120 cm of the window, on a wall of 30 cm.
        expect(leaf[size] / hole[size]).toBeCloseTo(2, 0);
      }
      const shown = await room.signs();
      await room.click(x, y);
      expect(await room.signs()).toEqual(shown);
      await expect(room.chosen).toHaveCount(1);
      await room.undo.click();
      await expect(room.openings).toHaveCount(0);
      await expect(room.undo).toBeDisabled();
    }
    room.expectNoSurprise();
  });

  test("3. the leaves follow while the window is dragged, on its wall and to another, and while it is widened", async ({ page }) => {
    const room = await open(page);
    await room.place("Window", 3_000, IN_TOP);
    const before = await sign(page);
    await room.grab(3_000, IN_TOP);
    await room.move(4_500, IN_TOP);
    const along = await sign(page);
    expect(along.leaves.map((leaf, i) => Math.round(leaf.x - (before.leaves[i]?.x ?? 0)))).toEqual([0, 1].map(() => Math.round(along.hole.x - before.hole.x)));
    await room.move(5_000, 7_900);
    const below = await sign(page);
    for (const leaf of below.leaves) expect(leaf.y + leaf.height).toBeLessThanOrEqual(below.hole.y + 3);
    await room.drop();
    await room.undo.click();
    expect(await sign(page)).toEqual(before);

    const { x, y } = await centreOf(page.locator(".handle").last());
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y, { steps: 4 });
    const wider = await sign(page);
    for (const leaf of wider.leaves) expect(leaf.height).toBeGreaterThan((before.leaves[0]?.height ?? 0) + 10);
    await page.mouse.up();
    await room.undo.click();
    expect(await sign(page)).toEqual(before);
    room.expectNoSurprise();
  });

  test("4. only the opening in the wall can be held, not its leaves", async ({ page }) => {
    const room = await open(page);
    await room.place("Window", 3_000, IN_TOP);
    const before = await room.signs();
    await room.click(6_000, 4_000);
    await expect(room.chosen).toHaveCount(0);
    await room.click(2_420, 300);
    await expect(room.chosen).toHaveCount(0);
    expect(await room.signs()).toEqual(before);
    await room.click(3_000, IN_TOP);
    await expect(room.chosen).toHaveCount(1);
  });
});

test.describe("windows, choosing how they open", () => {
  const FLIPS = ["Hinges on the other side", "Slide the other way", "Open to the other side", "Put it on the other side"] as const;
  const withWindow = async (page: Page) => {
    const room = await withSettings(page);
    await room.place("Window", 5_000, IN_TOP);
    await room.button("Window settings").click();
    await expect(room.panel("Window")).toBeVisible();
    return { ...room, tilts: page.getByRole("checkbox", { name: "Also tilts" }) };
  };

  test("1, 6 and 7. each way has its sign and its buttons, and one undo brings back the one before", async ({ page }) => {
    const room = await withWindow(page);
    await expect(room.type("Two leaves")).toBeChecked();
    await expect(page.getByRole("radio")).toHaveText(["One leaf", "Two leaves", "Sliding", "Tilting", "Fixed"]);
    const marks = await room.marks();
    for (const [name, parts, flips, tilts] of [
      ["One leaf", [1, 1, 1, 0], [0, 2], true],
      ["Two leaves", [2, 2, 2, 0], [2], true],
      ["Sliding", [0, 2, 1, 0], [1, 2], false],
      ["Tilting", [0, 0, 0, 1], [2], false],
      ["Fixed", [0, 0, 0, 0], [], false],
    ] as const) {
      const before = await room.signs();
      await room.type(name).click();
      await expect(room.type(name)).toBeChecked();
      for (const [i, part] of ["leaf", "pane", "arc", "dashed"].entries()) await expect(page.locator(`.opening .${part}`)).toHaveCount(parts[i] ?? 0);
      for (const [i, flip] of FLIPS.entries()) await expect(room.button(flip)).toHaveCount(flips.some((one) => one === i) ? 1 : 0);
      await expect(room.tilts).toHaveCount(tilts ? 1 : 0);
      expect(await room.marks()).toEqual(marks);
      const after = await room.signs();
      await room.undo.click();
      expect(await room.signs()).toEqual(before);
      await page.keyboard.press("ControlOrMeta+Shift+z");
      expect(await room.signs()).toEqual(after);
    }
    room.expectNoSurprise();
  });

  test("2, 4 and 7. the buttons flip the hinges and the side, on a level and an upright wall", async ({ page }) => {
    const room = await withSettings(page);
    for (const [x, y, along, across] of [[5_000, IN_TOP, "x", "y"], [10_150, 4_000, "y", "x"]] as const) {
      await room.place("Window", x, y);
      await room.button("Window settings").click();
      await room.type("One leaf").click();
      const signs = await room.signs();
      const was = await room.leafFrom();
      await room.button("Hinges on the other side").click();
      const hinged = await room.leafFrom();
      expect(hinged[along]).toBeCloseTo(-was[along], -1);
      expect(Math.sign(hinged[along])).toBe(-Math.sign(was[along]));
      expect(hinged[across]).toBe(was[across]);
      await room.button("Open to the other side").click();
      const flipped = await room.leafFrom();
      expect(flipped[along]).toBe(hinged[along]);
      expect(Math.sign(flipped[across])).toBe(-Math.sign(was[across]));
      await expect(room.toolbar).toBeVisible();
      await room.undo.click();
      await room.undo.click();
      expect(await room.signs()).toEqual(signs);
      await room.button("Close").click();
      await page.keyboard.press("Delete");
    }
    room.expectNoSurprise();
  });

  test("3 and 4. a sliding window slides the other way, and is on the other side", async ({ page }) => {
    const room = await withWindow(page);
    await room.type("Sliding").click();
    const arrow = page.locator(".opening .arc");
    const [drawn, box, hole] = [await arrow.getAttribute("d"), await arrow.boundingBox(), await page.locator(".opening .hole").boundingBox()];
    await room.button("Slide the other way").click();
    await expect(arrow).not.toHaveAttribute("d", drawn ?? "");
    expect((await arrow.boundingBox())?.y).toBeCloseTo(box?.y ?? 0, 0);
    await room.button("Open to the other side").click();
    expect((await arrow.boundingBox())?.y).toBeLessThan(hole?.y ?? 0);
    expect(box?.y).toBeGreaterThan(hole?.y ?? 0);
  });

  test("5. also tilts adds a dashed line to the leaves, and is found again after a fixed window", async ({ page }) => {
    const room = await withWindow(page);
    const leaves = await page.locator(".opening .leaf").evaluateAll((all) => all.map((leaf) => leaf.getAttribute("d")));
    await expect(room.tilts).not.toBeChecked();
    await room.tilts.click();
    await expect(room.tilts).toBeChecked();
    await expect(page.locator(".opening .dashed")).toHaveCount(1);
    expect(await page.locator(".opening .leaf").evaluateAll((all) => all.map((leaf) => leaf.getAttribute("d")))).toEqual(leaves);
    await room.type("Fixed").click();
    await expect(page.locator(".opening .dashed")).toHaveCount(0);
    await room.type("One leaf").click();
    await expect(room.tilts).toBeChecked();
    await expect(page.locator(".opening .dashed")).toHaveCount(1);
    for (let i = 0; i < 3; i++) await room.undo.click();
    await expect(room.tilts).not.toBeChecked();
    await expect(page.locator(".opening .dashed")).toHaveCount(0);
    room.expectNoSurprise();
  });

  test("in a low window of the browser, every setting can be reached", async ({ page }) => {
    const room = await withWindow(page);
    await page.setViewportSize({ width: 900, height: 420 });
    await expect(room.field("Height above the floor")).not.toBeInViewport();
    await room.field("Height above the floor").fill("0");
    await page.keyboard.press("Enter");
    await expect(room.field("Height above the floor")).toBeInViewport();
    await room.type("Fixed").click();
    await expect(room.type("Fixed")).toBeInViewport();
    room.expectNoSurprise();
  });
});

test("a French window is typed in the settings, and doesn't look like a double door", async ({ page }) => {
  const room = await withSettings(page);
  await room.place("Window", 3_000, IN_TOP);
  await room.button("Window settings").click();
  for (const [name, text] of [["Width", "140"], ["Height above the floor", "0"], ["Height", "215"]] as const) {
    await room.field(name).fill(text);
    await page.keyboard.press("Enter");
    await expect(room.error).toHaveCount(0);
    await expect(room.field(name)).toHaveValue(text);
  }
  await expect(room.type("Two leaves")).toBeChecked();
  await room.button("Close").click();
  await room.place("Door", 7_000, INSIDE_TOP);
  await room.button("Door settings").click();
  await room.type("Double").click();
  await expect(room.field("Width")).toHaveValue("140");
  await room.button("Close").click();
  await page.keyboard.press("Escape");
  await expect(room.chosen).toHaveCount(0);

  const look = (kind: "window" | "door") =>
    page.locator(`.opening.${kind}`).evaluate((sign) => {
      const box = (name: string) => [...sign.querySelectorAll<SVGGraphicsElement>(name)].map((part) => part.getBBox());
      const line = Number.parseFloat(getComputedStyle(sign.querySelector(".leaf") ?? sign).strokeWidth);
      return { glass: box(".glass").length, leaves: box(".leaf").map(({ width, height }) => [Math.round(width), Math.round(height)]), line };
    });
  const [window, door] = [await look("window"), await look("door")];
  // Both open 70 cm into the room.
  expect(window).toMatchObject({ glass: 1, leaves: [[40, 700], [40, 700]] });
  expect(door).toMatchObject({ glass: 0, leaves: [[0, 700], [0, 700]] });
  expect(door.line).toBeGreaterThan(2 * window.line);
  room.expectNoSurprise();
});
