// The acceptance scenarios of story 3 of furniture: pieces that are too high for a window, or in front of a door.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";
import { expectNames, outOfReach, zones } from "./whole-screen";

const { floors, ...project } = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../specs/008-several-levels/part-b/contracts/example.archi"), "utf8"));

const example = floors.find(({ id }: { id: string }) => id === project.ground);

/** Of 120 cm at 5 m along the wall at the top. */
const WINDOW = { id: "o1", wall: "w1", at: 5_000, kind: "window", width: 1_200, height: 1_200, bottom: 700, type: "double", hinges: "start", opensTo: "right", alsoTilts: false };
const DOOR = { id: "o1", wall: "w1", at: 5_000, kind: "door", width: 900, height: 2_100, bottom: 0, type: "single", hinges: "start", opensTo: "left" };
/** In the middle of the room. */
const CABINET = { id: "f1", kind: "base-cabinet", x: 5_000, y: 4_000, angle: 0, width: 600, depth: 600, height: 900, aboveFloor: 0 };
const WHY = "The base cabinet is 90 cm high, the window starts at 70 cm";

/** Opens a plan of one room of 10 by 8 metres, as a file. */
async function open(page: Page, openings: readonly object[], pieces: readonly object[], levels: readonly object[] = []) {
  const plan = {
    ...example,
    corners: example.corners.slice(0, 4),
    walls: example.walls.slice(0, 4).map((wall: object) => ({ ...wall, locked: false })),
    openings,
    pieces,
    rooms: [],
    steps: [],
    levels,
  };
  await page.addInitScript((text) => {
    const file = { kind: "file", name: "House.archi", getFile: () => Promise.resolve(new File([text], "House.archi")) };
    window.showOpenFilePicker = () => Promise.resolve([file as unknown as FileSystemFileHandle]);
  }, JSON.stringify({ ...project, floors: [plan] }));
  const room = await openRoom(page);
  await page.keyboard.press("ControlOrMeta+o");
  await expect(page.locator(".project-name")).toContainText("House");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const marked = page.locator(".covering");
  const signs = page.locator(".covering-sign");
  return {
    ...room,
    button,
    marked,
    signs,
    care: page.locator(".hint.care"),
    reasons: page.locator(".panel .reasons p"),
    settings: (kind: string) => page.getByRole("toolbar", { name: `Selected ${kind}` }).getByRole("button", { name: /ettings/ }),
    /** Exactly these are marked, each with stripes, a line and a sign. */
    expectMarked: async (...ids: string[]) => {
      await expect(marked).toHaveCount(ids.length);
      await expect(signs).toHaveCount(ids.length);
      for (const id of ids) {
        await expect(page.locator(`.covering[data-covering="${id}"]`)).toHaveAttribute("fill", "url(#stripes)");
        await expect(page.locator(`.covering-sign[data-sign="${id}"]`)).toBeVisible();
      }
    },
  };
}

test("1 and 2. a cabinet dragged under a window goes there, both are marked at once, and nothing is asked", async ({ page }) => {
  const room = await open(page, [WINDOW], [CABINET]);
  await room.expectMarked();
  await room.grab(5_000, 4_000);
  await room.move(5_000, 2_000);
  await expect(room.care).toHaveCount(0);
  await room.move(5_000, 300);
  await room.expectMarked("f1", "o1");
  await expect(room.care).toHaveText(WHY);
  await expect(room.care).toBeInViewport({ ratio: 1 });
  await expect(room.reason).toHaveCount(0);
  await room.drop();
  await expect(page.locator(".piece")).toHaveAttribute("transform", /^translate\(5000 300\)/);
  await expect(room.care).toHaveCount(0);
  await room.expectMarked("f1", "o1");

  // Going on with something else.
  await room.click(2_000, 6_000);
  await room.place("Door", 8_000, 8_000);
  await page.keyboard.press("Escape");
  await room.expectMarked("f1", "o1");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  room.expectNoSurprise();
});

test("3. a cabinet no higher than the start of the window marks nothing", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, height: 700 }]);
  await room.grab(5_000, 4_000);
  await room.move(5_000, 300);
  await room.expectMarked();
  await expect(room.care).toHaveCount(0);
  await room.drop();
  await expect(page.locator(".piece")).toHaveAttribute("transform", /^translate\(5000 300\)/);
  await room.expectMarked();
});

test("4. raising the window, or moving either away, removes both marks", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, y: 300 }]);
  await room.expectMarked("f1", "o1");
  await room.click(5_000, -150);
  await room.settings("window").click();
  const above = page.getByRole("textbox", { name: "Height above the floor in centimetres" });
  await above.fill("90");
  // While it is typed.
  await room.expectMarked();
  await expect(room.reasons).toHaveCount(0);
  await above.press("Enter");
  await room.expectMarked();
  await above.fill("89");
  await room.expectMarked("f1", "o1");
  await expect(room.reasons).toHaveText("The base cabinet is 90 cm high, the window starts at 89 cm.");
  await above.press("Enter");

  await room.grab(5_000, -150);
  await room.move(7_500, -150);
  await room.expectMarked();
  await room.drop();
  await room.expectMarked();
  await room.undo.click();
  await room.expectMarked("f1", "o1");

  // The size of the selected window is over the cabinet.
  await room.click(2_000, 6_000);
  await room.grab(5_000, 300);
  await room.move(5_000, 3_000);
  await room.expectMarked();
  await room.drop();
  await room.expectMarked();
});

test("4, by typing. lowering or raising the cabinet in its settings removes and brings back both marks", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, y: 300 }]);
  await room.click(5_000, 300);
  await room.settings("base cabinet").click();
  const field = (name: string) => page.getByRole("textbox", { name: `${name} in centimetres` });
  await field("Height").fill("70");
  // While it is typed.
  await room.expectMarked();
  await expect(room.reasons).toHaveCount(0);
  await field("Height").press("Enter");
  await room.expectMarked();
  await field("Height").fill("71");
  await room.expectMarked("f1", "o1");
  await expect(room.reasons).toHaveText("The base cabinet is 71 cm high, the window starts at 70 cm.");
  await field("Height").press("Escape");
  await room.expectMarked();
  // Over the window, which ends at 190 cm.
  await field("Above the floor").fill("189");
  await room.expectMarked("f1", "o1");
  await field("Above the floor").fill("190");
  // It leaves the window, but it is now too tall for the ceiling.
  await room.expectMarked("f1");
  await expect(room.reasons).toHaveText("The base cabinet goes up to 260 cm, the ceiling is at 250 cm.");
  await field("Above the floor").press("Enter");
  await expect(page.locator(".piece")).toHaveClass(/hung/);
  await room.undo.click();
  await room.undo.click();
  await room.expectMarked("f1", "o1");
  room.expectNoSurprise();
});

test("a height that is typed for the room brings marks and takes them away at once, and Escape brings the plan back", async ({ page }) => {
  const room = await open(page, [{ ...WINDOW, bottom: 900 }], [{ ...CABINET, y: 300, height: 800 }], [{ x: 1_000, y: 1_000, height: 50 }]);
  await room.expectMarked();
  await page.getByRole("button", { name: /5 cm higher/ }).click();
  const height = page.getByRole("textbox", { name: "Height in centimetres" });
  for (const [text, ids] of [["11", ["f1", "o1"]], ["10", []], ["15", ["f1", "o1"]], ["-30", []], ["20", ["f1", "o1"]]] as const) {
    await height.fill(text);
    await room.expectMarked(...ids);
  }
  await height.press("Escape");
  await room.expectMarked();
  await expect(height).toHaveValue("5");
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("5. the settings of both give the reason, and leave with the selection", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, y: 300, name: "Blue cabinet" }]);
  const reason = "Blue cabinet is 90 cm high, the window starts at 70 cm.";
  await room.click(5_000, 300);
  await room.expectMarked("f1", "o1");
  await room.settings("Blue cabinet").click();
  const panel = page.getByRole("complementary", { name: "Blue cabinet" });
  await expect(panel.getByRole("status")).toHaveText(reason);
  await expect(panel.getByRole("textbox", { name: "Height in centimetres" })).toHaveValue("90");
  await expect(room.settings("Blue cabinet")).toHaveAttribute("aria-pressed", "true");
  // Beside the handle on the back of the piece.
  await room.click(4_500, -150);
  await expect(page.getByRole("complementary", { name: "Window" }).getByRole("status")).toHaveText(reason);
  await room.expectMarked("f1", "o1");
  await room.click(2_000, 6_000);
  await expect(page.locator(".panel")).toHaveCount(0);
});

test("6. an opening placed or slid behind a tall piece goes there, and both are marked", async ({ page }) => {
  const wardrobe = { ...CABINET, kind: "wardrobe", x: 5_000, y: 300, width: 1_500, height: 2_000 };
  const room = await open(page, [], [wardrobe]);
  const why = "The wardrobe is in front of the door";
  await room.take("Door");
  await room.move(5_000, -100);
  await expect(room.marked).toHaveCount(2);
  await expect(room.care).toHaveText(why);
  await room.click(5_000, -100);
  await expect(room.care).toHaveCount(0);
  await expect(room.marked).toHaveCount(2);

  await room.grab(5_000, -150);
  await room.move(8_000, -150);
  await expect(room.marked).toHaveCount(0);
  await expect(room.care).toHaveCount(0);
  await room.move(5_300, -150);
  await expect(room.marked).toHaveCount(2);
  await expect(room.care).toHaveText(why);
  await expect(room.care).toBeInViewport({ ratio: 1 });
  await room.drop();
  await expect(room.marked).toHaveCount(2);
  await expect(page.locator(".opening")).toHaveCount(1);
  room.expectNoSurprise();
});

test("7. a wall cabinet that starts over the top of a door marks nothing", async ({ page }) => {
  const over = { ...CABINET, kind: "wall-cabinet", depth: 350, height: 300, aboveFloor: 2_100 };
  const room = await open(page, [DOOR], [over]);
  await room.grab(5_000, 4_000);
  await room.move(5_000, 175);
  await room.expectMarked();
  await room.drop();
  await expect(page.locator(".piece")).toHaveAttribute("transform", /^translate\(5000 175\)/);
  await room.expectMarked();
});

test("a piece taken from the list says it before the click, instead of what the click does", async ({ page }) => {
  const room = await open(page, [WINDOW], []);
  await room.button("Furnish").click();
  await room.button("Kitchen").click();
  await page.locator(".kind").getByRole("button", { name: "Base cabinet" }).first().click();
  await room.move(5_000, 3_000);
  await expect(page.locator(".hint")).toHaveText("Click to place. Esc to cancel");
  await room.move(5_000, 300);
  await expect(page.locator(".hint")).toHaveText(WHY);
  await room.click(5_000, 300);
  await expect(room.marked).toHaveCount(2);
});

test("a wall that brings its window to a piece says it too", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, y: 1_500 }]);
  await room.grab(2_000, -150);
  await room.move(2_000, 1_000);
  await room.expectMarked("f1", "o1");
  await expect(room.care).toHaveText(WHY);
  await room.drop();
  await room.expectMarked("f1", "o1");
});

test("the marks are over the plan and under the handles, and let clicks through", async ({ page }) => {
  await open(page, [WINDOW], [{ ...CABINET, y: 300 }]);
  const sign = await centreOf(page.locator('.covering-sign[data-sign="f1"]'));
  await page.mouse.click(sign.x, sign.y);
  await expect(page.locator(".piece.selected")).toHaveCount(1);
  const isAfter = (first: string, then: string) =>
    page.evaluate(([a = "", b = ""]) => {
      const [one, other] = [document.querySelector(a), document.querySelector(b)];
      return !!one && !!other && (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }, [first, then]);
  for (const under of [".floor", ".piece", ".wall-grip", ".opening", ".room", ".size"]) expect(await isAfter(under, ".coverings"), under).toBe(true);
  expect(await isAfter(".coverings", ".handle.turn")).toBe(true);
  const window = await centreOf(page.locator('.covering-sign[data-sign="o1"]'));
  await page.mouse.click(window.x, window.y);
  await expect(page.locator(".opening.selected")).toHaveCount(1);
});

test("the sign of a piece doesn't hide the width of the selected window behind it", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, y: 300 }]);
  const sign = page.locator('.covering-sign[data-sign="f1"]');
  const before = await centreOf(sign);
  await room.click(5_000, -150);
  const [mark, width] = [await sign.boundingBox(), await page.locator('[data-opening-size="width"]').boundingBox()];
  if (!mark || !width) throw new Error("Not on screen.");
  expect(mark.y).toBeGreaterThanOrEqual(width.y + width.height - 1);
  await page.keyboard.press("Escape");
  expect(await centreOf(sign)).toEqual(before);
});

test("screen readers hear what a piece covers after its name", async ({ page }) => {
  const room = await open(page, [WINDOW], [{ ...CABINET, y: 300 }, { ...CABINET, id: "f2", x: 1_000 }]);
  await expect(page.getByRole("img", { name: `Base cabinet. ${WHY}`, exact: true })).toHaveCount(1);
  await expect(page.getByRole("img", { name: "Base cabinet", exact: true })).toHaveCount(1);
  await room.grab(5_000, 300);
  await room.move(5_100, 300);
  await expect(page.getByRole("status").filter({ hasText: WHY })).toHaveCount(1);
  await room.drop();
});

for (const size of [{ width: 1280, height: 800 }, { width: 760, height: 600 }]) {
  test(`in a window of ${size.width} pixels, the settings of a piece leave everything in reach`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await open(page, [WINDOW], [{ ...CABINET, x: 7_000, name: "A very long name that goes on and on until sixty characters" }]);
    const before = await zones(page);
    await room.grab(7_000, 4_000);
    await room.move(5_000, 300);
    await expect(room.care).toBeInViewport({ ratio: 1 });
    await room.drop();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(room.reasons).toHaveCount(1);
    expect(await zones(page)).toEqual(before);
    await expectNames(page);
    // In a small window, the panel scrolls.
    for (const control of await page.locator(".panel button, .panel input").all()) await control.click({ trial: true });
    await page.getByRole("button", { name: "Close", exact: true }).click();
    expect(await outOfReach(page)).toEqual([]);
    room.expectNoSurprise();
  });
}

test("a French window is marked with what stands against it, on the opening in the wall and not on its leaves", async ({ page }) => {
  const french = { ...WINDOW, width: 1_400, height: 2_150, bottom: 0 };
  const room = await open(page, [french], [{ ...CABINET, height: 400 }]);
  // Under its leaves, which go 70 cm into the room, but not against it.
  await room.grab(5_000, 4_000);
  await room.move(5_000, 700);
  await room.expectMarked();
  await room.move(5_000, 300);
  await room.expectMarked("f1", "o1");
  await expect(room.care).toHaveText("The base cabinet is in front of the window");
  await room.drop();
  await room.expectMarked("f1", "o1");
  /** From its top to its bottom on screen, without the thickness of its line. */
  const between = (selector: string) =>
    page.locator(selector).evaluate((shape: SVGGraphicsElement) => {
      const { y, height } = shape.getBBox();
      const matrix = shape.getScreenCTM();
      if (!matrix) throw new Error("It isn't on screen.");
      return [matrix.f + matrix.d * y, matrix.f + matrix.d * (y + height)] as const;
    });
  const [marked, hole] = [await between('.covering[data-covering="o1"]'), await between(".opening .hole")];
  expect(marked[0]).toBeCloseTo(hole[0], 0);
  expect(marked[1]).toBeCloseTo(hole[1], 0);
  const sign = await centreOf(page.locator('.covering-sign[data-sign="o1"]'));
  expect(sign.y).toBeGreaterThan(hole[0]);
  expect(sign.y).toBeLessThan(hole[1]);
  room.expectNoSurprise();
});

/** Of 200 cm, in the middle of the room. */
const WARDROBE = { id: "f1", kind: "wardrobe", x: 5_000, y: 4_000, angle: 0, width: 1_000, depth: 600, height: 2_000, aboveFloor: 0 };
const TALL = "The wardrobe goes up to 200 cm, the ceiling is at 190 cm";

/** Opens the settings of the floor, and gives the field of its ceiling height. */
async function ceilingOf(page: Page) {
  await page.locator(".floor-name").click();
  await page.getByRole("button", { name: /^Settings of / }).click();
  return page.getByRole("textbox", { name: "Ceiling height in centimetres" });
}

test("a lower ceiling marks what is too tall for it while it is typed, and refuses nothing", async ({ page }) => {
  const room = await open(page, [DOOR], [WARDROBE, CABINET].map((piece, i) => ({ ...piece, id: `f${i + 1}`, x: 3_000 + 4_000 * i })));
  await room.expectMarked();
  const ceiling = await ceilingOf(page);
  await ceiling.fill("205");
  await room.expectMarked("o1");
  await ceiling.fill("190");
  await room.expectMarked("f1", "o1");
  await page.keyboard.press("Enter");
  await expect(page.locator(".panel .error")).toHaveCount(0);
  await room.click(3_000, 4_000);
  await room.settings("Wardrobe").click();
  await expect(room.reasons).toHaveText([`${TALL}.`]);
  await expect(page.getByRole("img", { name: /^Wardrobe/ })).toHaveAccessibleName(`Wardrobe. ${TALL}`);
  await room.click(5_000, -150);
  await expect(room.reasons).toHaveText(["The door goes up to 210 cm, the ceiling is at 190 cm."]);
  await room.expectMarked("f1", "o1");
  await (await ceilingOf(page)).fill("220");
  await room.expectMarked();
});

test("what is too tall moves as freely as anything else, and the label says why meanwhile", async ({ page }) => {
  const room = await open(page, [WINDOW], [WARDROBE]);
  await (await ceilingOf(page)).fill("190");
  await page.keyboard.press("Enter");
  await room.grab(5_000, 4_000);
  await room.move(7_000, 5_000);
  await expect(room.care).toHaveText(TALL);
  // In front of the window too: the label gives that one, the settings both, and there is still one mark each.
  await room.move(5_000, 300);
  await expect(room.care).toHaveText("The wardrobe is 200 cm high, the window starts at 70 cm");
  await room.drop();
  await room.expectMarked("f1", "o1");
  await room.settings("Wardrobe").click();
  await expect(room.reasons).toHaveText(["The wardrobe is 200 cm high, the window starts at 70 cm.", `${TALL}.`]);
  // Outside, there is no ceiling.
  await room.grab(5_000, 300);
  await room.move(5_000, -1_000);
  await room.drop();
  await expect(page.locator('.covering[data-covering="f1"]')).toHaveCount(0);
  room.expectNoSurprise();
});

test("a door that isn't on the floor shows its height, and one on the floor doesn't", async ({ page }) => {
  const door = { kind: "door", width: 900, height: 2_100, type: "single", hinges: "start", opensTo: "right" };
  const room = await open(page, [{ id: "o1", wall: "w1", at: 3_000, ...door, bottom: 200 }, { id: "o2", wall: "w1", at: 7_000, ...door, bottom: 0 }], []);
  const above = page.getByRole("textbox", { name: "Height above the floor in centimetres" });
  await room.click(7_000, -150);
  await room.settings("door").click();
  await expect(page.getByRole("textbox", { name: "Width in centimetres" })).toBeVisible();
  await expect(above).toHaveCount(0);
  await room.click(3_000, -150);
  await expect(above).toHaveValue("20");
  await above.fill("0");
  await expect(above).toHaveValue("0");
  await page.keyboard.press("Enter");
  await room.undo.click();
  await expect(above).toHaveValue("20");
});
