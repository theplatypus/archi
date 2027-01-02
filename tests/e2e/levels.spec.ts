// The acceptance scenarios of stories 4 and 5 of several levels: a platform or a sunken part in a room, and what follows a height, with real pointer gestures.
import { type Page, expect, test } from "@playwright/test";
import { type Plan } from "../../src/core";
import { BOTTOM, TOP, partitioned, rectangle, withLevels, withOpening, withPiece, withStep, writePlan } from "../core/build";
import { openFile, openRoom } from "./plan-on-screen";
import { expectNames, outOfReach } from "./whole-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const height = page.getByLabel("Height in centimetres");
  const takeStep = async () => {
    if (!(await page.getByRole("button", { name: /^Level step/ }).isVisible())) await page.getByRole("button", { name: "Build", exact: true }).click();
    await page.getByRole("button", { name: /^Level step/ }).click();
  };
  const click = async (x: number, y: number) => {
    await room.move(x, y);
    await room.click(x, y);
  };
  return {
    ...room,
    click,
    height,
    steps: page.locator(".step-sign"),
    labels: page.locator(".level"),
    marks: page.locator(".step-line.mark"),
    toolbar: page.locator(".selection-toolbar"),
    hint: page.locator(".hint"),
    takeStep,
    draw: async (...points: readonly (readonly [number, number])[]) => {
      await takeStep();
      for (const [x, y] of points) await click(x, y);
    },
    /** As a screen reader says them. */
    levels: () => page.locator(".level").evaluateAll((labels) => labels.map((label) => label.getAttribute("aria-label") ?? "").sort((a, b) => a.localeCompare(b))),
    /** Everything drawn for the steps, to compare two moments. */
    drawn: () => page.locator(".step-sign path").evaluateAll((paths) => paths.map((path) => path.getAttribute("d")).join(" ")),
  };
}

const ACROSS = [[3_000, 0], [3_000, 8_000]] as const;
const PLATFORM = [[6_000, 1_500], [8_500, 1_500], [8_500, 3_000], [6_000, 3_000], [6_000, 1_500]] as const;

test("a step from wall to wall divides the room, and the height can be typed at once", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await expect(room.steps).toHaveCount(1);
  await expect(room.height).toBeFocused();
  await expect(room.height).toHaveValue("15");
  // The whole text is selected, so that typing replaces it.
  await page.keyboard.type("-30");
  await expect(page.locator(".level.selected")).toHaveText(/−30 cm/);
  await page.keyboard.press("Enter");
  expect(await room.levels()).toEqual(["Room, 30 cm lower", "Room, at the main height"]);
  // The smaller side.
  await expect(page.locator(".panel")).toContainText("24.0 m²");
  await expect(page.locator(".panel")).toContainText("280 cm");
  await expect(page.locator(".wall-grip")).toHaveCount(4);
  await expect(page.locator(".shade")).toHaveCount(1);
  room.expectNoSurprise();
});

test("a step that comes back to its start is a platform", async ({ page }) => {
  const room = await open(page);
  await room.draw(...PLATFORM);
  await expect(room.height).toBeFocused();
  await expect(room.height).toHaveValue("15");
  await expect(page.locator(".panel")).toContainText("3.8 m²");
  expect(await room.levels()).toEqual(["Room, 15 cm higher", "Room, at the main height"]);
  room.expectNoSurprise();
});

test("marks point to the lower side, also without colour", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  /** 1 when the first mark goes to the right, -1 to the left. */
  const towards = async () => {
    const [, from, to] = /^M(\S+) \S+L(\S+) /.exec((await room.marks.getAttribute("d")) ?? "") ?? [];
    return Math.sign(Number(to) - Number(from));
  };
  // The left is 15 cm higher.
  expect(await towards()).toBe(1);
  await room.height.fill("-30");
  await page.keyboard.press("Enter");
  expect(await towards()).toBe(-1);
  await room.height.fill("0");
  await page.keyboard.press("Enter");
  await expect(room.marks).toHaveAttribute("d", "");
  await expect(room.steps).toHaveCount(1);
});

test("the room keeps one name, one area and its sizes", async ({ page }) => {
  const room = await open(page);
  const before = { sizes: await room.sizes(), walls: await room.walls(), total: await room.total.textContent() };
  await room.draw(...ACROSS);
  await room.height.fill("-30");
  await page.keyboard.press("Enter");
  await room.grab(3_000, 2_000);
  await room.move(4_500, 2_000);
  await room.drop();
  await page.keyboard.press("Escape");
  await expect(page.locator(".room")).toHaveCount(1);
  expect({ sizes: await room.sizes(), walls: await room.walls(), total: await room.total.textContent() }).toEqual(before);
});

test("dragging a step changes both levels all along, and one undo puts it back", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await page.keyboard.press("Escape");
  const before = await room.drawn();
  await room.grab(3_000, 2_000);
  const seen = new Set<string>();
  for (const x of [3_500, 4_000, 4_500]) {
    await room.move(x, 2_000);
    seen.add(await room.drawn());
  }
  expect(seen.size).toBe(3);
  await room.drop();
  await expect(room.toolbar).toHaveAttribute("aria-label", "Selected step, 15 cm lower on the right");
  await room.undo.click();
  expect(await room.drawn()).toBe(before);
  room.expectNoSurprise();
});

test("deleting a step leaves the larger level, and one undo brings both back", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await room.height.fill("-30");
  await page.keyboard.press("Enter");
  await room.click(3_000, 2_000);
  await room.toolbar.getByRole("button", { name: "Delete" }).click();
  await expect(room.steps).toHaveCount(0);
  await expect(room.labels).toHaveCount(0);
  await room.undo.click();
  await expect(room.steps).toHaveCount(1);
  expect(await room.levels()).toEqual(["Room, 30 cm lower", "Room, at the main height"]);
});

test("an unfinished step says what is missing, and Escape drops it", async ({ page }) => {
  const room = await open(page);
  await room.takeStep();
  await room.move(5_000, 3_000);
  await expect(room.hint).toHaveText("Click on a wall, or here for a platform");
  await room.click(5_000, 2_000);
  await room.move(10_000, 2_000);
  await expect(room.reason).toHaveText("Go back to the start to close it");
  await room.click(10_000, 2_000);
  await expect(room.steps).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".anchor")).toHaveCount(0);
  await expect(room.undo).toBeDisabled();
  // The tool is still there, for another try.
  await expect(page.getByRole("button", { name: /^Level step/ })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Level step/ })).toHaveAttribute("aria-pressed", "false");
});

test("a line of a typed length, and a typed distance to the wall", async ({ page }) => {
  const room = await open(page);
  await room.takeStep();
  await room.click(3_000, 0);
  await room.move(3_000, 2_000);
  await page.keyboard.type("250");
  await expect(room.hint).toHaveText("250 cm, press Enter");
  await page.keyboard.press("Enter");
  await room.click(0, 2_500);
  await expect(room.steps).toHaveCount(1);
  await page.keyboard.press("Escape");
  await room.click(3_000, 1_000);
  await page.locator("[data-step-size=right]").click();
  const distance = page.getByLabel("Distance to the wall");
  await expect(distance).toHaveValue("300");
  await distance.fill("400");
  await page.keyboard.press("Enter");
  await expect(distance).toHaveCount(0);
  await expect(page.locator("[data-step-size=right]")).toContainText("400");
});

test("a height up to the ceiling is refused with a reason", async ({ page }) => {
  const room = await open(page);
  await room.draw(...PLATFORM);
  await room.height.fill("250");
  await expect(page.locator(".panel")).toContainText("Room at +250 cm would reach the ceiling");
  await room.height.fill("400");
  await expect(page.locator(".panel")).toContainText("From -300 to 300 cm");
  await page.keyboard.press("Escape");
  expect(await room.levels()).toEqual(["Room, 15 cm higher", "Room, at the main height"]);
});

test("with the keyboard, labels open their level and Delete removes a step", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel")).toHaveCount(0);
  await page.getByRole("button", { name: "Room, 15 cm higher" }).focus();
  await page.keyboard.press("Enter");
  await expect(room.height).toBeFocused();
  await expect(room.height).toHaveValue("15");
  await room.click(3_000, 2_000);
  await page.keyboard.press("Delete");
  await expect(room.steps).toHaveCount(0);
});

test("a click on a label opens that level", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await room.labels.filter({ hasText: /0 cm/ }).last().click();
  await expect(room.height).toHaveValue("0");
  await expect(room.height).toBeFocused();
});

test("the label of a small platform appears after zooming in", async ({ page }) => {
  const room = await open(page);
  await room.draw([6_000, 2_000], [6_600, 2_000], [6_600, 2_500], [6_000, 2_500], [6_000, 2_000]);
  await expect(room.steps).toHaveCount(1);
  expect(await room.levels()).toEqual(["Room, at the main height"]);
  await room.move(6_300, 2_250);
  await page.keyboard.down("Control");
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect.poll(room.levels).toContain("Room, 15 cm higher");
});

test("labels keep off the name of the room and the distances of a step", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await room.click(3_000, 2_000);
  const boxes = (selector: string) => page.locator(selector).evaluateAll((found) => found.map((each) => each.getBoundingClientRect().toJSON() as DOMRect));
  const labels = await boxes(".level rect");
  expect(labels).toHaveLength(2);
  const others = [...(await boxes(".room text")), ...(await boxes("[data-step-size] text"))];
  expect(others.length).toBeGreaterThan(2);
  for (const a of labels) {
    for (const b of others) expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
  }
});

test("a selected platform still shows its height, and nothing covers its sizes", async ({ page }) => {
  const room = await open(page);
  await room.draw(...PLATFORM);
  await page.keyboard.press("Escape");
  for (const [x, y] of [[7_000, 1_500], [7_000, 3_000], [6_000, 2_000], [8_500, 2_000]] as const) {
    await room.click(x, y);
    await expect(room.toolbar).toBeVisible();
    expect(await room.levels()).toEqual(["Room, 15 cm higher", "Room, at the main height"]);
    const bar = await room.toolbar.boundingBox();
    const sizes = await page.locator(".step-sizes text").evaluateAll((texts) => texts.map((text) => text.getBoundingClientRect().toJSON() as DOMRect));
    expect(sizes).toHaveLength(6);
    for (const size of sizes) expect(bar && (bar.x + bar.width <= size.left || bar.x >= size.right || bar.y + bar.height <= size.top || bar.y >= size.bottom)).toBe(true);
  }
});

test("furniture on a step is caught before it", async ({ page }) => {
  const room = await open(page);
  await room.draw(...ACROSS);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Furnish", exact: true }).click();
  await page.getByRole("button", { name: "Living room", exact: true }).click();
  await page.locator(".kind").getByRole("button", { name: "Armchair" }).first().click();
  await room.click(3_000, 3_000);
  await expect(page.locator(".piece.selected")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await room.click(3_000, 3_000);
  await expect(page.locator(".piece.selected")).toHaveCount(1);
  await expect(page.locator(".step-sign.selected")).toHaveCount(0);
});

test("a home without steps shows nothing new, and its tools take as many clicks as before", async ({ page }) => {
  const room = await open(page);
  await expect(page.locator(".step-sign, .level, .shade")).toHaveCount(0);
  await room.click(5_000, -150);
  await expect(room.selected).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: /^Partition/ }).click();
  await room.click(4_000, 0);
  await room.click(4_000, 8_000);
  await expect(page.locator(".wall-grip")).toHaveCount(5);
  await expect(page.locator(".step-sign, .level, .shade")).toHaveCount(0);
  room.expectNoSurprise();
});

for (const size of [{ width: 1_280, height: 800 }, { width: 1_024, height: 640 }]) {
  test(`every control can be reached and has a name at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await open(page);
    await room.takeStep();
    expect(await outOfReach(page)).toEqual([]);
    // In a small window, the panel makes room while something is drawn, and comes back.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /^Level step/ })).toBeVisible();
    await room.draw(...ACROSS);
    await expect(room.height).toBeVisible();
    expect(await outOfReach(page)).toEqual([]);
    await expectNames(page, ".panel");
    await page.keyboard.press("Escape");
    await room.click(3_000, 2_000);
    expect(await outOfReach(page)).toEqual([]);
    await page.locator("[data-step-size]").first().click();
    expect(await outOfReach(page)).toEqual([]);
    await expectNames(page, ".size-field");
  });
}

// Story 5.

/** Opens a plan of 10 by 8 metres. */
async function openPlan(page: Page, plan: Plan) {
  const room = await openFile(page, writePlan(plan));
  const field = (name: string) => page.getByRole("textbox", { name: `${name} in centimetres` });
  const panel = page.locator(".panel");
  return {
    ...room,
    panel,
    height: field("Height"),
    above: field("Height above the floor"),
    ceiling: field("Ceiling height"),
    upTo: panel.locator(".lies").filter({ hasText: "Up to the ceiling" }).locator("b"),
    sills: page.locator(".sill"),
    marked: page.locator(".covering"),
    /** The names of the rooms, from left to right. */
    name: (i: number) => page.locator(".room").nth(i),
    button: page.getByRole("button", { name: "Height", exact: true }),
    settings: (kind: string) => page.getByRole("toolbar", { name: `Selected ${kind}` }).getByRole("button", { name: /ettings/ }).click(),
    openLevel: (name: RegExp) => page.getByRole("button", { name }).click(),
  };
}

/** Cut in two at 5 m, with a height on the left. */
const halves = (plan: Plan, left: number) => withLevels(withStep(plan, "t1", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, left]);
/** Two rooms, with an opening between them. */
const between = (kind: "door" | "plain" | "window") => withOpening(partitioned(), "o", "p", 2_500, kind);

test("5.1 and 5.2. a whole room gets a height without drawing, and the door to the next one shows the step", async ({ page, browserName }) => {
  const room = await openPlan(page, between("door"));
  await expect(room.sills).toHaveCount(0);
  await room.name(0).click();
  await page.keyboard.type("Living room");
  await expect(room.button).toBeVisible();
  // Safari doesn't go to buttons with Tab.
  if (browserName === "webkit") await room.button.click();
  else {
    await page.keyboard.press("Tab");
    await expect(room.button).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(room.panel).toContainText("Level in Living room");
  await expect(room.height).toBeFocused();
  await expect(room.height).toHaveValue("0");
  await page.keyboard.type("-15");
  await expect(room.sills).toHaveText("15 cm");
  await expect(room.sills).toHaveAttribute("aria-label", "Step of 15 cm in the door");
  await page.keyboard.press("Enter");
  await expect(page.locator(".level")).toHaveText(/−15 cm/);
  await expect(page.locator(".step-sign")).toHaveCount(0);
  // Towards the left, which is lower.
  const [, from, to] = /^M(\S+) \S+L(\S+) /.exec((await room.sills.locator(".mark").getAttribute("d")) ?? "") ?? [];
  expect(Number(to)).toBeLessThan(Number(from));
  await room.undo.click();
  await expect(room.sills).toHaveCount(0);
  await expect(room.name(0)).toContainText("Living room");
  room.expectNoSurprise();
});

test("a click on Height keeps the name, and a room that a step divides has no such button", async ({ page }) => {
  const room = await openPlan(page, rectangle);
  await room.name(0).click();
  await page.keyboard.type("Studio");
  await room.button.click();
  await expect(room.panel).toContainText("Level in Studio");
  await page.keyboard.press("Escape");
  await expect(room.name(0)).toContainText("Studio");
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: /^Level step/ }).click();
  for (const [x, y] of ACROSS) await room.click(x, y);
  await expect(page.locator(".step-sign")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await room.name(0).click();
  await expect(page.getByRole("textbox", { name: "Room name" })).toBeVisible();
  await expect(room.button).toHaveCount(0);
});

for (const kind of ["door", "plain"] as const) {
  test(`the difference in a ${kind === "plain" ? "plain opening" : kind} keeps off the size of its wall, also when it is selected`, async ({ page }) => {
    const plan = withOpening(partitioned(), "o", "p", 4_000, kind);
    const room = await openPlan(page, withLevels(plan, [1_000, 1_000, -300]));
    const label = room.sills.locator("rect");
    const isClear = async (others: string) => {
      const box = await label.boundingBox();
      if (!box) throw new Error("It has no difference.");
      for (const other of await page.locator(others).all()) {
        const on = await other.boundingBox();
        if (!on) continue;
        const isApart = on.x >= box.x + box.width || on.x + on.width <= box.x || on.y >= box.y + box.height || on.y + on.height <= box.y;
        expect(isApart, others).toBe(true);
      }
    };
    await expect(room.sills).toHaveText("30 cm");
    await isClear(".size text, .room text, .level");
    await room.click(4_000, 4_000);
    await expect(page.locator(".selection-toolbar")).toBeVisible();
    await isClear(".size text, .opening-size text, .selection-toolbar");
    await page.getByRole("button", { name: "Sizes", exact: true }).click();
    await page.keyboard.press("Escape");
    await isClear(".size text, .room text, .level");
  });
}

test("a window between two heights has no sign, and neither has a door without a difference", async ({ page }) => {
  const plan = withOpening(between("window"), "d", "p", 6_000, "door");
  const room = await openPlan(page, withLevels(plan, [1_000, 1_000, -300], [8_000, 1_000, -300]));
  await expect(page.locator(".level")).toHaveCount(2);
  await expect(room.sills).toHaveCount(0);
});

test("5.3. a window keeps its place when the level beside it goes up, and the chest in front of it is marked", async ({ page }) => {
  const furnished = withPiece(withOpening(rectangle, "o", TOP, 2_500), "f1", 2_500, 300, { kind: "base-cabinet", height: 800 });
  const room = await openPlan(page, halves(furnished, 50));
  await expect(room.marked).toHaveCount(0);
  await room.openLevel(/5 cm higher/);
  const before = await room.signs();
  await room.height.fill("20");
  await expect(room.marked).toHaveCount(2);
  await room.height.press("Enter");
  expect(await room.signs()).toEqual(before);
  await room.click(2_500, -150);
  await room.settings("window");
  await expect(room.above).toHaveValue("70");
  await room.openLevel(/20 cm higher/);
  await room.height.fill("0");
  await expect(room.marked).toHaveCount(0);
  await room.height.press("Enter");
  await room.click(2_500, -150);
  await room.settings("window");
  await expect(room.above).toHaveValue("90");
  room.expectNoSurprise();
});

test("5.4. a piece that fits under a window is marked with it once it is on a platform", async ({ page }) => {
  const furnished = withPiece(withOpening(withOpening(rectangle, "o", TOP, 2_500), "o2", TOP, 7_500), "f1", 7_500, 300, { kind: "base-cabinet", height: 800 });
  const room = await openPlan(page, halves(furnished, 200));
  await expect(room.marked).toHaveCount(0);
  await room.grab(7_500, 300);
  await room.move(2_500, 300);
  await expect(room.marked).toHaveCount(2);
  await expect(page.locator(".hint.care")).toHaveText("The base cabinet is 80 cm high, the window starts at 70 cm");
  await room.drop();
  await expect(room.marked).toHaveCount(2);
  room.expectNoSurprise();
});

test("5.5. a level with its own ceiling has that much space, and nothing else moves", async ({ page }) => {
  const room = await openPlan(page, withPiece(halves(rectangle, 1_350), "f1", 7_000, 4_000));
  await room.openLevel(/135 cm higher/);
  await expect(room.upTo).toHaveText("115 cm");
  const same = page.getByRole("checkbox", { name: "Same ceiling as the floor" });
  await expect(same).toBeChecked();
  await expect(room.ceiling).toHaveCount(0);
  const drawn = () => page.locator(".wall-grip, .piece, .step-sign path, .level").evaluateAll((all) => all.map((one) => `${one.getAttribute("d")} ${one.getAttribute("transform")}`).join());
  const before = await drawn();
  await same.click();
  await expect(room.ceiling).toHaveValue("115");
  await room.ceiling.fill("250");
  await expect(room.upTo).toHaveText("250 cm");
  await room.ceiling.press("Enter");
  expect(await drawn()).toBe(before);
  await room.ceiling.fill("99");
  await expect(room.panel.getByRole("alert")).toHaveText("From 100 to 1\u202f000 cm.");
  await same.click();
  await expect(room.upTo).toHaveText("115 cm");
  await expect(room.ceiling).toHaveCount(0);
  await expect(same).toBeFocused();
  room.expectNoSurprise();
});

test("5.6. a wardrobe that is too tall on its platform is marked while the height is typed", async ({ page }) => {
  const room = await openPlan(page, halves(withPiece(rectangle, "f1", 2_500, 300, { height: 2_150 }), 100));
  await room.openLevel(/10 cm higher/);
  await room.height.fill("60");
  await expect(room.marked).toHaveCount(1);
  await expect(room.panel.getByRole("alert")).toHaveCount(0);
  await room.height.press("Enter");
  await room.click(2_500, 300);
  await room.settings("wardrobe");
  await expect(room.panel.locator(".reasons")).toHaveText("The wardrobe goes up to 215 cm, the ceiling is at 190 cm.");
  // Its sizes are over the label while it is selected.
  await room.click(8_000, 6_000);
  await room.openLevel(/60 cm higher/);
  await room.height.fill("30");
  await expect(room.marked).toHaveCount(0);
  room.expectNoSurprise();
});

test("5.7. a door whose two rooms go down stays where it is, and 0 puts it on the floor", async ({ page }) => {
  const room = await openPlan(page, between("door"));
  await room.click(4_000, 2_500);
  await room.settings("door");
  await expect(room.above).toHaveCount(0);
  for (const i of [0, 1]) {
    await room.name(i).click();
    await room.button.click();
    await page.keyboard.type("-30");
    await page.keyboard.press("Enter");
    await expect(room.sills).toHaveCount(1 - i);
  }
  await page.keyboard.press("Escape");
  await room.click(4_000, 2_500);
  await room.settings("door");
  await expect(room.above).toHaveValue("30");
  await room.above.fill("0");
  await room.above.press("Enter");
  await expect(room.above).toHaveValue("0");
  await room.undo.click();
  await expect(room.above).toHaveValue("30");
  room.expectNoSurprise();
});

for (const size of [{ width: 1_280, height: 800 }, { width: 1_024, height: 640 }]) {
  test(`the Height button and the settings of a ceiling can be reached and have names at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await openPlan(page, rectangle);
    await room.name(0).click();
    expect(await outOfReach(page)).toEqual([]);
    await room.button.click();
    await page.getByRole("checkbox", { name: "Same ceiling as the floor" }).click();
    await expect(room.ceiling).toBeVisible();
    expect(await outOfReach(page)).toEqual([]);
    await expectNames(page, ".panel");
  });
}
