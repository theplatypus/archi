// The acceptance scenarios of furniture, with real pointer gestures.
import { type Page, expect, test } from "@playwright/test";
import { FURNITURE_BY_ROOM, PIECE_KINDS, type PieceKind } from "../../src/core/plan/kinds";
import { centreOf, openRoom } from "./plan-on-screen";
import { expectNames, outOfReach, zones } from "./whole-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const take = async (type: string, piece: string) => {
    if ((await button("Furnish").getAttribute("aria-pressed")) !== "true") await button("Furnish").click();
    const back = button("All rooms");
    if (await back.count()) await back.click();
    await button(type).click();
    await page.locator(".kind").getByRole("button", { name: piece }).first().click();
  };
  return {
    ...room,
    button,
    take,
    /** Adds a piece and leaves it selected. */
    put: async (type: string, piece: string, x: number, y: number) => {
      await take(type, piece);
      await room.move(x, y);
      await room.click(x, y);
    },
    pieces: page.locator(".piece"),
    chosen: page.locator(".piece.selected"),
    hint: page.locator(".hint"),
    toolbar: (name: string) => page.getByRole("toolbar", { name: `Selected ${name}` }),
    /** Its place, angle and size, in millimetres. */
    chosenPlace: async () => {
      const chosen = page.locator(".piece.selected");
      const [, x, y, angle] = /translate\((\S+) (\S+)\) rotate\((\S+)\)/.exec((await chosen.getAttribute("transform")) ?? "") ?? [];
      const body = chosen.locator(".body");
      const [width, depth] = [await body.getAttribute("width"), await body.getAttribute("height")];
      return { x: Number(x), y: Number(y), angle: Number(angle), width: Number(width), depth: Number(depth) };
    },
    /** Its distances to the walls, then its width and its depth, in centimetres. */
    marks: async () => {
      const read = async (look: string) => (await page.locator(`.piece-sizes .size.${look} text`).allTextContents()).map((text) => Number.parseFloat(text.replace("\u202f", "")));
      return { away: await read("selected"), own: await read("chip") };
    },
  };
}

test("1. a bed picked in the list of the bedroom shows to scale, with its distances to the walls", async ({ page }) => {
  const room = await open(page);
  await room.take("Bedroom", "Double bed");
  await room.move(5_000, 4_000);
  await expect(room.chosen).toHaveCount(1);
  await expect(room.hint).toHaveText("Click to place. Esc to cancel");
  const { away, own } = await room.marks();
  expect(own).toEqual([160, 200]);
  const [left = 0, right = 0, behind = 0, ahead = 0] = away;
  expect(left + right).toBe(1_000 - 160);
  expect(behind + ahead).toBe(800 - 200);
  const [floor, bed] = [await page.locator(".floor").boundingBox(), await room.chosen.locator(".body").boundingBox()];
  if (!floor || !bed) throw new Error("Not on screen.");
  expect(Math.abs(bed.width / floor.width - 0.16)).toBeLessThan(0.005);
  // Also without the sizes of the walls.
  await room.button("Sizes").click();
  await room.move(5_010, 4_000);
  expect((await room.marks()).away).toHaveLength(4);
  await expect(room.undo).toBeDisabled();
});

test("2. near a wall, it turns its back to it and touches it", async ({ page }) => {
  const room = await open(page);
  await room.take("Bedroom", "Double bed");
  for (const [x, y, place] of [
    [1_050, 4_000, { x: 1_000, angle: 270 }],
    [5_000, 1_050, { y: 1_000, angle: 0 }],
    [8_950, 4_000, { x: 9_000, angle: 90 }],
    [5_000, 6_950, { y: 7_000, angle: 180 }],
  ] as const) {
    await room.move(x, y);
    expect(await room.chosenPlace()).toMatchObject(place);
    // Nothing to read where it touches.
    expect((await room.marks()).away).toHaveLength(3);
    await expect(room.guides.first()).toBeAttached();
  }
});

test("3. a click places it, selects it and ends the tool, and one undo removes it", async ({ page }) => {
  const room = await open(page);
  await room.put("Bedroom", "Double bed", 5_000, 1_050);
  await expect(room.hint).toHaveCount(0);
  await expect(room.chosen).toHaveAttribute("data-kind", "double-bed");
  await expect(room.toolbar("double bed")).toBeVisible();
  await expect(page.locator(".kind [aria-pressed=true]")).toHaveCount(0);
  await room.move(2_000, 5_000);
  expect(await room.chosenPlace()).toMatchObject({ y: 1_000 });
  await room.undo.click();
  await expect(room.pieces).toHaveCount(0);
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("4. where there is no space nearby, it says so and a click adds nothing", async ({ page }) => {
  const room = await open(page);
  // A gap of 50 cm between two walls that are a metre thick.
  await room.button("Build").click();
  await page.getByRole("button", { name: /^Wall/ }).click();
  for (const y of [2_000, 3_500]) {
    await room.click(1_000, y);
    await room.click(9_000, y);
    await page.keyboard.press("Escape");
  }
  await page.keyboard.press("Escape");
  await room.click(3_000, 2_000);
  await room.button("Wall settings").click();
  for (const y of [2_000, 3_500]) {
    await room.click(3_000, y);
    await page.getByRole("textbox", { name: "Thickness in centimetres" }).fill("100");
    await page.keyboard.press("Enter");
  }
  await room.take("Living room", "Sofa");
  await room.move(5_000, 2_750);
  await room.click(5_000, 2_750);
  await expect(room.reason).toHaveText("No space here for the sofa");
  await expect(room.pieces).toHaveCount(0);
  await room.click(5_000, 6_000);
  await expect(room.pieces).toHaveCount(1);
  room.expectNoSurprise();
});

test("5. Escape ends the tool and changes nothing", async ({ page }) => {
  const room = await open(page);
  const before = await room.walls();
  await room.take("Kitchen", "Fridge");
  await room.move(3_000, 3_000);
  await expect(room.pieces).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(room.pieces).toHaveCount(0);
  await expect(room.hint).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Kitchen" })).toBeVisible();
  expect(await room.walls()).toEqual(before);
  await expect(room.undo).toBeDisabled();
});

for (const [way, remove] of [
  ["the button", (page: Page) => page.getByRole("button", { name: "Delete", exact: true }).click()],
  ["the keyboard", (page: Page) => page.keyboard.press("Delete")],
] as const) {
  test(`6. ${way} deletes the selected piece without a question, and one undo brings it back`, async ({ page }) => {
    const room = await open(page);
    await room.put("Dining room", "Table", 5_000, 5_500);
    const place = await room.chosenPlace();
    await room.click(1_000, 7_000);
    await expect(room.chosen).toHaveCount(0);
    await room.click(5_000, 5_500);
    await remove(page);
    await expect(room.pieces).toHaveCount(0);
    await room.undo.click();
    await room.click(5_000, 5_500);
    expect(await room.chosenPlace()).toEqual(place);
    room.expectNoSurprise();
  });
}

test("dragging 1 and 2. a piece follows the pointer with its distances, turns to a wall with a guide, and lines up with another one", async ({ page }) => {
  const room = await open(page);
  await room.put("Living room", "Sofa", 3_000, 5_000);
  await room.put("Living room", "Armchair", 7_000, 3_000);
  const armchair = await room.chosenPlace();
  // From where it is held, not by its middle.
  await room.grab(3_500, 5_200);
  await room.move(5_500, 5_700);
  expect(await room.chosenPlace()).toMatchObject({ x: 5_000, y: 5_500, angle: 0 });
  await expect(room.chosen).toHaveAttribute("data-kind", "sofa");
  const [left = 0, right = 0] = (await room.marks()).away;
  expect(left + right).toBe(1_000 - 200);
  await room.move(9_850, 5_700);
  expect((await room.chosenPlace()).angle).toBe(90);
  expect((await room.marks()).away).toHaveLength(3);
  await expect(room.guides.first()).toBeAttached();
  // Its left side on that of the armchair.
  const inLine = armchair.x - armchair.width / 2 + 1_000;
  await room.move(inLine + 40 + 500, 4_700);
  expect(await room.chosenPlace()).toMatchObject({ x: inLine, angle: 0 });
  await expect(room.guides).toHaveCount(1);
  await room.drop();
  await expect(room.guides).toHaveCount(0);
  room.expectNoSurprise();
});

test("dragging 3. it slides along a wall, then is in the other room, and three undos bring everything back", async ({ page }) => {
  const room = await open(page);
  await room.button("Build").click();
  await page.getByRole("button", { name: /^Partition/ }).click();
  await room.click(5_000, 100);
  await room.click(5_000, 7_900);
  await page.keyboard.press("Escape");
  await room.put("Living room", "Sofa", 2_500, 4_000);
  const start = await room.chosenPlace();
  await room.grab(2_500, 4_000);
  await room.move(4_900, 4_000);
  const before = await room.chosenPlace();
  expect(before.x).toBeLessThan(5_000);
  await room.move(4_950, 5_500);
  const along = await room.chosenPlace();
  expect(along.x).toBe(before.x);
  expect(along.y).toBeGreaterThan(5_300);
  await room.move(5_080, 5_500);
  expect((await room.chosenPlace()).x).toBeGreaterThan(5_000);
  await room.drop();
  await room.button("Turn by a quarter").click();
  await room.grab(6_000, 5_500);
  await room.move(7_500, 5_500);
  await room.drop();
  for (let i = 0; i < 3; i++) await room.undo.click();
  expect(await room.chosenPlace()).toEqual(start);
  room.expectNoSurprise();
});

test("dragging 4. the button makes a quarter turn, and the round handle gives any angle", async ({ page }) => {
  const room = await open(page);
  await room.put("Living room", "Sofa", 5_000, 4_000);
  for (const angle of [90, 180]) {
    await room.button("Turn by a quarter").click();
    expect(await room.chosenPlace()).toMatchObject({ x: 5_000, y: 4_000, angle });
  }
  const [handle, middle] = [await centreOf(page.locator(".handle.turn .knob")), await centreOf(room.chosen.locator(".body"))];
  const turnBy = async (degrees: number) => {
    const turn = (degrees * Math.PI) / 180;
    const [x, y] = [handle.x - middle.x, handle.y - middle.y];
    await page.mouse.move(middle.x + x * Math.cos(turn) - y * Math.sin(turn), middle.y + x * Math.sin(turn) + y * Math.cos(turn), { steps: 6 });
  };
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await turnBy(43);
  expect((await room.chosenPlace()).angle).toBe(225);
  await page.keyboard.down("Alt");
  await turnBy(37);
  expect((await room.chosenPlace()).angle).toBe(217);
  await page.mouse.up();
  await page.keyboard.up("Alt");
  expect(await room.chosenPlace()).toMatchObject({ x: 5_000, y: 4_000, angle: 217 });
  await room.undo.click();
  expect((await room.chosenPlace()).angle).toBe(180);
  room.expectNoSurprise();
});

test("dragging 5. a copy of a chair is beside it and selected, and can be copied again", async ({ page }) => {
  const room = await open(page);
  await room.put("Dining room", "Chair", 5_000, 5_500);
  const first = await room.chosenPlace();
  for (const times of [1, 2]) {
    await room.button("Copy").click();
    await expect(room.pieces).toHaveCount(1 + times);
    await expect(room.chosen).toHaveCount(1);
    expect(await room.chosenPlace()).toEqual({ ...first, x: first.x + times * first.width });
  }
  await room.undo.click();
  await expect(room.pieces).toHaveCount(2);
  room.expectNoSurprise();
});

test("dragging 6. Escape puts it back, and there is nothing more to undo", async ({ page }) => {
  const room = await open(page);
  await room.put("Living room", "Sofa", 5_000, 3_000);
  const place = await room.chosenPlace();
  const grabs = [
    async () => room.grab(5_000, 3_000),
    async () => {
      const { x, y } = await centreOf(page.locator(".handle.turn .knob"));
      await page.mouse.move(x, y);
      await page.mouse.down();
    },
  ];
  for (const grab of grabs) {
    await grab();
    await room.move(3_000, 5_500);
    expect(await room.chosenPlace()).not.toEqual(place);
    await page.keyboard.press("Escape");
    expect(await room.chosenPlace()).toEqual(place);
    await room.drop();
    expect(await room.chosenPlace()).toEqual(place);
  }
  await room.undo.click();
  await expect(room.pieces).toHaveCount(0);
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("a piece can be dragged out from under another one, also by the name of the room", async ({ page }) => {
  const room = await open(page);
  await room.put("Dining room", "Chair", 5_000, 4_000);
  const chair = await room.chosenPlace();
  await room.put("Dining room", "Table", 5_000, 4_000);
  await room.click(1_000, 7_000);
  // The chair is the highest, then comes the table under it.
  await room.click(5_000, 4_000);
  await expect(room.chosen).toHaveAttribute("data-kind", "chair");
  await room.click(5_000, 4_000);
  await expect(room.chosen).toHaveAttribute("data-kind", "table");
  await room.grab(5_000, 4_000);
  await room.move(5_000, 6_000);
  await room.drop();
  await expect(room.chosen).toHaveAttribute("data-kind", "table");
  expect(await room.chosenPlace()).toMatchObject({ x: 5_000, y: 6_000 });
  await room.click(5_000, 4_000);
  await expect(room.chosen).toHaveAttribute("data-kind", "chair");
  expect(await room.chosenPlace()).toEqual(chair);
  await expect(page.getByRole("textbox", { name: "Room name" })).toHaveCount(0);
});

test("the round handle covers no size of the piece, however small it is", async ({ page }) => {
  const room = await open(page);
  for (const [type, name] of [["Dining room", "Chair"], ["Bedroom", "Bedside table"], ["Living room", "TV unit"], ["Living room", "Sofa"], ["Bedroom", "Double bed"]] as const) {
    await room.put(type, name, 5_000, 4_000);
    const knob = await page.locator(".handle.turn .knob").boundingBox();
    const others = [...(await page.locator(".piece-sizes .size.chip rect").all()), page.getByRole("toolbar", { name: /^Selected/ })];
    expect(others).toHaveLength(3);
    for (const other of others) {
      const box = await other.boundingBox();
      if (!knob || !box) throw new Error("Not on screen.");
      const apart = knob.x >= box.x + box.width || box.x >= knob.x + knob.width || knob.y >= box.y + box.height || box.y >= knob.y + knob.height;
      expect(apart, `${name}: ${await other.getAttribute("class")}`).toBe(true);
    }
    await page.keyboard.press("Delete");
  }
});

for (const { room: type, kinds } of FURNITURE_BY_ROOM) {
  test(`every usual size of ${type} takes one click, and the plan shows it in that size with its sign`, async ({ page }) => {
    test.slow();
    const room = await open(page);
    await room.button("Furnish").click();
    await room.button(type).click();
    await expect(page.locator(".kind")).toHaveCount(kinds.length);
    for (const [i, kind] of kinds.entries()) {
      const list = page.locator(".kind").nth(i);
      const { first, sizes, name } = PIECE_KINDS[kind];
      const choices: { button: number; size: readonly number[] }[] = [
        { button: 0, size: first },
        ...(sizes.length > 1 ? sizes.map((size, k) => ({ button: k + 1, size })) : []),
      ];
      await expect(list.getByRole("button")).toHaveCount(choices.length);
      for (const { button, size } of choices) {
        const choice = list.getByRole("button").nth(button);
        await expect(choice).toHaveAccessibleName(new RegExp(`^${name}`));
        await choice.click();
        await expect(choice).toHaveAttribute("aria-pressed", "true");
        await room.move(5_000, 4_000, 1);
        await expect(room.chosen).toHaveAttribute("data-kind", kind);
        expect(await room.chosenPlace()).toMatchObject({ width: size[0], depth: size[1], angle: 0 });
        // Too narrow on screen for its sign.
        if (kind === "mirror-cabinet") {
          await expect(room.chosen.locator(".sign")).toHaveCount(0);
          await page.keyboard.press("Escape");
          continue;
        }
        // A table and a bench are only an outline.
        const isPlain = (["table", "bench"] satisfies PieceKind[] as PieceKind[]).includes(kind);
        const sign = await room.chosen.locator(".sign").getAttribute("d");
        if (isPlain) expect(sign).toBe("");
        else expect(sign).toMatch(/^M(?!.*(NaN|Infinity|undefined))/);
        await page.keyboard.press("Escape");
      }
    }
    room.expectNoSurprise();
  });
}

test("a piece that isn't on the floor has a dashed outline, and clicks go down a stack", async ({ page }) => {
  const room = await open(page);
  await room.put("Kitchen", "Wall cabinet", 4_000, 180);
  await expect(room.chosen).toHaveClass(/hung/);
  await room.put("Kitchen", "Base cabinet", 4_000, 310);
  await expect(room.chosen).not.toHaveClass(/hung/);
  // The higher one is drawn last, whichever was placed first.
  await expect(room.pieces.last()).toHaveAttribute("data-kind", "wall-cabinet");
  await room.click(8_000, 5_000);
  for (const kind of ["wall-cabinet", "base-cabinet", "wall-cabinet"]) {
    await room.click(4_000, 200);
    await expect(room.chosen).toHaveAttribute("data-kind", kind);
  }
  await room.click(4_000, 500);
  await expect(room.chosen).toHaveAttribute("data-kind", "base-cabinet");
  // A wall takes the selection.
  await room.click(5_000, 8_150);
  await expect(room.chosen).toHaveCount(0);
  await expect(room.selected).toHaveCount(1);
  await room.click(4_000, 500);
  await expect(room.selected).toHaveCount(0);
  await expect(room.chosen).toHaveCount(1);
});

test("the name of a room stays readable over a piece, and a click there selects the piece", async ({ page }) => {
  const room = await open(page);
  await room.put("Bedroom", "Double bed", 5_000, 4_000);
  await room.click(1_000, 7_000);
  await expect(page.locator(".room text").first()).toBeVisible();
  await room.click(5_000, 4_000);
  await expect(room.chosen).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: "Room name" })).toHaveCount(0);
  await page.keyboard.press("Delete");
  await room.click(5_000, 4_000);
  await expect(page.getByRole("textbox", { name: "Room name" })).toBeVisible();
});

test("Alt stops it from turning to a wall", async ({ page }) => {
  const room = await open(page);
  await room.take("Living room", "Sofa");
  await room.move(500, 4_000);
  expect((await room.chosenPlace()).angle).toBe(270);
  await page.keyboard.down("Alt");
  await room.move(505, 4_000);
  expect((await room.chosenPlace()).angle).toBe(0);
  await page.keyboard.up("Alt");
});

for (const size of [{ width: 1280, height: 800 }, { width: 760, height: 600 }]) {
  test(`in a window of ${size.width} pixels, no zone moves and every control can be reached`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await open(page);
    const before = await zones(page);
    const check = async (when: string) => {
      expect(await zones(page), when).toEqual(before);
      await expectNames(page);
    };
    await room.button("Furnish").click();
    await check("types of room");
    // In a small window, the list scrolls.
    for (const type of await page.locator(".room-type").all()) await type.click({ trial: true });
    await room.button("Kitchen").click();
    await check("the kitchen");
    // Longer than the window, so it scrolls, and its end can be reached.
    await page.locator(".kind").last().scrollIntoViewIfNeeded();
    await expect(room.button("Close")).toBeInViewport({ ratio: 1 });
    await page.locator(".kind").last().getByRole("button").first().click();
    // Out of the way of the plan in a small window.
    await expect(page.locator(".panel")).toHaveCount(size.width > 1_100 ? 1 : 0);
    await room.move(5_000, 4_000);
    await check("placing");
    await room.click(5_000, 4_000);
    await room.button("Close").click();
    await expect(room.toolbar("washing machine")).toBeVisible();
    await check("selected");
    expect(await outOfReach(page)).toEqual([]);
    room.expectNoSurprise();
  });
}

// Story 6: real sizes.

const fieldOf = (page: Page) => (name: string, unit = "centimetres") => page.getByRole("textbox", { name: name === "Name" ? name : `${name} in ${unit}`, exact: true });

test("sizes 1. every setting of a piece is kept as one step", async ({ page }) => {
  const room = await open(page);
  await room.put("Bedroom", "Wardrobe", 5_000, 4_000);
  await room.toolbar("wardrobe").getByRole("button", { name: "Settings" }).click();
  const field = fieldOf(page);
  const start = await room.chosenPlace();
  expect(start).toEqual({ x: 5_000, y: 4_000, angle: 0, width: 1_500, depth: 600 });
  // Enter keeps the first, and going to the next field keeps the others.
  await field("Width").fill("123,4");
  expect(await room.chosenPlace()).toMatchObject({ width: 1_234, x: 5_000 });
  await expect(room.toolbar("wardrobe")).toBeVisible();
  await field("Width").press("Enter");
  await field("Depth").fill("55");
  await field("Height").fill("215");
  await field("Above the floor").fill("10");
  await field("Angle", "degrees").fill("12.5");
  await field("Name").fill("Grandma's wardrobe");
  // The name is too long for the piece, which screen readers still call by it.
  await expect(page.getByRole("img", { name: "Grandma's wardrobe", exact: true })).toHaveCount(1);
  await field("Name").press("Enter");
  expect(await room.chosenPlace()).toEqual({ x: 5_000, y: 4_000, angle: 12.5, width: 1_234, depth: 550 });
  await expect(page.getByRole("complementary", { name: "Grandma's wardrobe" })).toBeVisible();
  await expect(room.toolbar("Grandma's wardrobe")).toBeVisible();
  for (const [name, value, unit] of [["Width", "123.4"], ["Depth", "55"], ["Height", "215"], ["Above the floor", "10"], ["Angle", "12.5", "degrees"]] as const) {
    await expect(field(name, unit)).toHaveValue(value);
  }
  await expect(room.chosen).toHaveClass(/hung/);
  for (let i = 0; i < 6; i++) await room.undo.click();
  expect(await room.chosenPlace()).toEqual(start);
  await expect(field("Name")).toHaveValue("");
  await expect(field("Height")).toHaveValue("200");
  await expect(room.chosen).not.toHaveClass(/hung/);
  // Only its placement is left.
  await room.undo.click();
  await expect(room.pieces).toHaveCount(0);
  await expect(room.undo).toBeDisabled();
  room.expectNoSurprise();
});

test("sizes 2. the handle of a side moves that side only, down to 10 cm and up to a wall", async ({ page }) => {
  const room = await open(page);
  await room.put("Bedroom", "Wardrobe", 5_000, 4_000);
  const handle = (side: string) => page.locator(`[data-grip="${side}-side"]`);
  await expect(page.locator('[data-grip$="-side"]')).toHaveCount(4);
  const hold = async (side: string) => {
    const { x, y } = await centreOf(handle(side));
    await page.mouse.move(x, y);
    await page.mouse.down();
  };
  await hold("right");
  await room.move(6_250, 4_500);
  expect(await room.chosenPlace()).toMatchObject({ y: 4_000, depth: 600 });
  const { x, width } = await room.chosenPlace();
  expect(x - width / 2).toBe(4_250);
  expect(Math.abs(width - 2_000)).toBeLessThanOrEqual(20);
  await room.move(11_000, 4_000);
  await expect(room.reason).toHaveText("A wall is in the way");
  expect(await room.chosenPlace()).toMatchObject({ x: 7_125, width: 5_750 });
  await room.move(1_000, 4_000);
  await expect(room.reason).toHaveCount(0);
  expect(await room.chosenPlace()).toMatchObject({ x: 4_300, width: 100 });
  await room.move(5_250, 4_000);
  await room.drop();
  await expect(room.toolbar("wardrobe")).toBeVisible();
  await room.undo.click();
  expect(await room.chosenPlace()).toMatchObject({ x: 5_000, width: 1_500 });

  await hold("back");
  await room.move(1_500, -500);
  expect(await room.chosenPlace()).toEqual({ x: 5_000, y: 2_150, angle: 0, width: 1_500, depth: 4_300 });
  await room.drop();
  await room.undo.click();
  expect(await room.chosenPlace()).toMatchObject({ y: 4_000, depth: 600 });
  room.expectNoSurprise();
});

test("sizes 3. a distance to a wall that is clicked and typed moves the piece to it, in its size", async ({ page }) => {
  const room = await open(page);
  await room.put("Bedroom", "Wardrobe", 5_000, 4_000);
  const size = (part: string) => page.locator(`[data-piece-size="${part}"] rect`);
  await size("left").click();
  const field = page.getByRole("textbox", { name: "Distance to the wall in centimetres" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("425");
  await page.keyboard.type("50");
  // While it is typed.
  expect(await room.chosenPlace()).toEqual({ x: 1_250, y: 4_000, angle: 0, width: 1_500, depth: 600 });
  await expect(page.locator('[data-grip$="-side"]')).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(field).toHaveCount(0);
  expect(await room.chosenPlace()).toMatchObject({ x: 1_250, width: 1_500 });
  expect((await room.marks()).away[0]).toBe(50);

  await size("left").click();
  await page.keyboard.type("900");
  await expect(page.getByRole("alert")).toHaveText("No space: a wall is in the way.");
  await expect(room.button("Apply")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(field).toHaveCount(0);
  expect(await room.chosenPlace()).toMatchObject({ x: 1_250 });

  for (const [part, name, typed, change] of [["width", "Width", "80", { width: 800, x: 1_250 }], ["depth", "Depth", "75,5", { depth: 755, y: 4_000 }]] as const) {
    await size(part).click();
    await expect(page.getByRole("textbox", { name: `${name} in centimetres` })).toBeFocused();
    await page.keyboard.type(typed);
    await room.button("Apply").click();
    expect(await room.chosenPlace()).toMatchObject(change);
  }
  for (let i = 0; i < 3; i++) await room.undo.click();
  expect(await room.chosenPlace()).toEqual({ x: 5_000, y: 4_000, angle: 0, width: 1_500, depth: 600 });

  // Clicking elsewhere closes the field, and applies nothing.
  await size("width").click();
  await page.keyboard.type("80");
  await room.click(8_000, 6_500);
  await expect(page.locator(".size-field")).toHaveCount(0);
  await expect(room.pieces.locator(".body")).toHaveAttribute("width", "1500");
  room.expectNoSurprise();
});

test("sizes 4. another usual size of a base cabinet is one click and one step", async ({ page }) => {
  const room = await open(page);
  await room.put("Kitchen", "Base cabinet", 5_000, 310);
  await room.toolbar("base cabinet").getByRole("button", { name: "Settings" }).click();
  const usual = page.getByRole("group", { name: "Usual sizes of Base cabinet" });
  await expect(usual.getByRole("button", { pressed: true })).toHaveText("60");
  await usual.getByRole("button", { name: "Base cabinet 80 by 60 cm" }).click();
  expect(await room.chosenPlace()).toMatchObject({ x: 5_000, y: 300, width: 800, depth: 600 });
  await expect(usual.getByRole("button", { pressed: true })).toHaveText("80");
  await room.undo.click();
  expect(await room.chosenPlace()).toMatchObject({ width: 600 });

  // In the corner, there is no space for more.
  await usual.getByRole("button", { name: "Base cabinet 30 by 60 cm" }).click();
  await fieldOf(page)("Width").fill("5");
  await expect(page.getByRole("alert")).toHaveText("From 10 to 1\u202f000 cm.");
  await page.keyboard.press("Escape");
  expect(await room.chosenPlace()).toMatchObject({ width: 300 });
  await expect(page.locator(".panel")).toHaveCount(1);
  room.expectNoSurprise();
});

test("a usual size without space changes nothing, and says why beside the piece", async ({ page }) => {
  const room = await open(page);
  await room.put("Kitchen", "Base cabinet", 310, 310);
  const { x } = await room.chosenPlace();
  expect(x).toBe(300);
  await room.toolbar("base cabinet").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Base cabinet 120 by 60 cm" }).click();
  await expect(room.toolbar("base cabinet").getByRole("status")).toHaveText("No space: a wall is in the way");
  expect(await room.chosenPlace()).toMatchObject({ width: 600 });
});

test("sizes 5. Other is a plain box, which gets a name and sizes", async ({ page }) => {
  const room = await open(page);
  await room.put("Other", "Other", 5_000, 4_000);
  await expect(page.locator(".piece-name")).toHaveText("Other");
  await room.toolbar("other").getByRole("button", { name: "Settings" }).click();
  const field = fieldOf(page);
  await field("Name").fill("Piano");
  await field("Width").fill("150");
  await field("Depth").fill("65");
  await field("Height").fill("120");
  await field("Height").press("Enter");
  await expect(page.locator(".piece-name")).toHaveText("Piano");
  expect(await room.chosenPlace()).toMatchObject({ width: 1_500, depth: 650 });
  await field("Name").fill("");
  await field("Name").press("Enter");
  await expect(page.locator(".piece-name")).toHaveText("Other");
  await expect(page.getByRole("complementary", { name: "Other" })).toBeVisible();
  room.expectNoSurprise();
});

test("going back with the keyboard never leaves a control under the title of the panel", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 600 });
  const room = await open(page);
  /** How far the control that has the focus is under the title, after each Shift+Tab from the last one. */
  const covered = async (steps: number) => {
    const found: number[] = [];
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press("Shift+Tab");
      const under = await page.evaluate(() => {
        const [now, title] = [document.activeElement, document.querySelector(".panel header")];
        if (!now || !title || title.contains(now) || !now.closest(".panel")) return 0;
        return title.getBoundingClientRect().bottom - (now.closest(".field") ?? now).getBoundingClientRect().top;
      });
      found.push(Math.max(0, under));
    }
    return found;
  };
  await room.button("Furnish").click();
  await room.button("Kitchen").click();
  await page.locator(".kind button").last().focus();
  expect(await covered(50)).toEqual(Array(50).fill(0));
  await room.put("Bathroom", "Shower", 6_500, 4_000);
  await room.toolbar("shower").getByRole("button", { name: "Settings" }).click();
  await fieldOf(page)("Angle", "degrees").focus();
  expect(await covered(12)).toEqual(Array(12).fill(0));
});

test("a small piece can still be held between its handles", async ({ page }) => {
  const room = await open(page);
  await room.put("Dining room", "Chair", 5_000, 4_000);
  await room.grab(5_000, 4_000);
  await room.move(6_000, 4_000);
  expect(await room.chosenPlace()).toMatchObject({ width: 450, depth: 500 });
  expect((await room.chosenPlace()).x).toBeGreaterThan(5_900);
  await room.drop();
  // On the smallest one, the handles are smaller too.
  await room.toolbar("chair").getByRole("button", { name: "Settings" }).click();
  await fieldOf(page)("Width").fill("10");
  await expect(page.locator('[data-grip="right-side"] .knob')).toHaveAttribute("r", "3");
});

for (const size of [{ width: 1280, height: 800 }, { width: 760, height: 600 }]) {
  test(`in a window of ${size.width} pixels, the settings and the field of a size leave everything in reach`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await open(page);
    const before = await zones(page);
    // The one with the longest list of usual sizes.
    await room.put("Bathroom", "Shower", 6_500, 4_000);
    await room.toolbar("shower").getByRole("button", { name: "Settings" }).click();
    const angle = fieldOf(page)("Angle", "degrees");
    await angle.scrollIntoViewIfNeeded();
    await expect(angle).toBeInViewport({ ratio: 1 });
    await angle.fill("400");
    await expect(page.getByRole("alert")).toHaveText("From 0 to 359.9°.");
    const fits = await page.locator(".panel").evaluate((panel) => panel.scrollWidth <= panel.clientWidth);
    expect(fits).toBe(true);
    await page.keyboard.press("Escape");
    expect(await zones(page)).toEqual(before);
    await expectNames(page);
    // In a small window, the panel scrolls.
    for (const control of await page.locator(".panel button, .panel input").all()) await control.click({ trial: true });
    await room.button("Close").click();
    expect(await outOfReach(page)).toEqual([]);

    await page.locator('[data-piece-size="width"] rect').click();
    await page.keyboard.type("5");
    await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await expect(room.button("Cancel")).toBeInViewport({ ratio: 1 });
    expect(await outOfReach(page)).toEqual([]);
    room.expectNoSurprise();
  });
}
