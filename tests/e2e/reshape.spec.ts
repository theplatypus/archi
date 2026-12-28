// Reshaping a home that has doors and windows, with real pointer gestures. The seven acceptance scenarios of story 3 of
// doors-and-windows, then the five of story 4 of furniture, each undone in one step.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

const TOP = -150;

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  const holes = page.locator(".opening .hole");
  return {
    ...room,
    /** Places a window of 120 cm, and leaves nothing selected and no panel open. */
    window: async (x: number, y = TOP) => {
      await room.place("Window", x, y);
      for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
    },
    /** A partition from the bottom wall to the top one. */
    partition: async (x: number) => {
      await button("Build").click();
      await button(/^Partition/).click();
      await room.click(x, 8_150);
      await room.click(x, TOP);
      for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
    },
    /** Middle of each opening on screen, from left to right. */
    places: async () => {
      const middles = await Promise.all((await holes.all()).map(async (hole) => centreOf(hole)));
      return middles.map(({ x, y }) => [Math.round(x), Math.round(y)] as const).sort((a, b) => a[0] - b[0]);
    },
    /** Pixels for a length in millimetres. */
    pixels: async (length: number) => {
      const box = await page.locator(".floor").first().boundingBox();
      if (!box) throw new Error("There is no floor.");
      return (length * box.height) / 8_000;
    },
    /** Lets go, then checks that one undo gives back the plan from before the drag. */
    dropAndUndo: async (before: { walls: string[]; places: (readonly [number, number])[] }, places: () => Promise<(readonly [number, number])[]>) => {
      await room.drop();
      await room.undo.click();
      expect(await room.walls()).toEqual(before.walls);
      expect(await places()).toEqual(before.places);
      room.expectNoSurprise();
    },
  };
}

const near = (a: number | undefined, b: number, within = 2) => expect(Math.abs((a ?? Number.NaN) - b)).toBeLessThanOrEqual(within);

test("1. a window keeps its place when the wall beside it is dragged away", async ({ page }) => {
  const room = await open(page);
  await room.window(3_000);
  const before = { walls: await room.walls(), places: await room.places() };
  await room.grab(-150, 3_000);
  await room.move(-1_150, 3_000);
  await expect(room.total).toHaveText("88.0 m²");
  expect(await room.places()).toEqual(before.places);
  await room.dropAndUndo(before, room.places);
});

test("2. a window goes with its wall", async ({ page }) => {
  const room = await open(page);
  await room.window(3_000);
  const before = { walls: await room.walls(), places: await room.places() };
  const metre = await room.pixels(1_000);
  await room.grab(7_000, TOP);
  await room.move(7_000, TOP + 1_000);
  await expect(room.total).toHaveText("70.0 m²");
  const [[x, y] = [], [startX = 0, startY = 0] = []] = [(await room.places())[0], before.places[0]];
  near(x, startX);
  near(y, startY + metre);
  await room.dropAndUndo(before, room.places);
});

test("3 and 4. a corner pushes a window, which pushes the next one, and both come back in the same gesture", async ({ page }) => {
  const room = await open(page);
  await room.window(5_500);
  await room.window(7_000);
  const before = { walls: await room.walls(), places: await room.places() };
  const metre = await room.pixels(1_000);
  await room.grab(10_150, 3_000);
  await room.move(6_150, 3_000);
  await expect(room.total).toHaveText("48.0 m²");
  const pushed = await room.places();
  const [first = 0, second = 0] = pushed.map(([x]) => x);
  expect(first).toBeLessThan((before.places[0]?.[0] ?? 0) - metre / 2);
  // Side by side, 120 cm apart.
  near(second - first, 1.2 * metre);
  await room.move(10_150, 3_000);
  await expect(room.total).toHaveText("80.0 m²");
  expect(await room.places()).toEqual(before.places);
  await room.move(6_150, 3_000);
  expect(await room.places()).toEqual(pushed);
  await room.dropAndUndo(before, room.places);
});

test("5. without space left, the wall stops and the label names the window", async ({ page }) => {
  const room = await open(page);
  await room.window(7_000);
  const before = { walls: await room.walls(), places: await room.places() };
  await room.grab(10_150, 3_000);
  await room.move(800, 3_000);
  await expect(room.reason).toHaveText("No space for the window");
  await expect(room.total).toHaveText("9.6 m²");
  const stopped = await room.walls();
  // Far beyond, where the plan would be impossible for other reasons too.
  await room.move(-2_500, 3_000);
  await expect(room.reason).toHaveText("No space for the window");
  expect(await room.walls()).toEqual(stopped);
  await room.move(5_150, 3_000);
  await expect(room.reason).toHaveCount(0);
  await room.dropAndUndo(before, room.places);
});

test("6. a partition goes past a window, which stays in its place", async ({ page }) => {
  const room = await open(page);
  await room.partition(3_000);
  await room.window(6_000);
  const before = { walls: await room.walls(), places: await room.places() };
  await room.grab(3_000, 4_000);
  await room.move(5_800, 4_000);
  expect(await room.places()).not.toEqual(before.places);
  await room.move(8_000, 4_000);
  expect(await room.places()).toEqual(before.places);
  await expect(room.reason).toHaveCount(0);
  await room.dropAndUndo(before, room.places);
});

test("7. a wall that turns keeps its window, at the same distance to the end that didn't move", async ({ page }) => {
  const room = await open(page);
  await room.window(3_000);
  await room.click(7_000, TOP);
  const before = { walls: await room.walls(), places: await room.places() };
  const metre = await room.pixels(1_000);
  const corner = await centreOf(room.handles.last());
  await page.mouse.move(corner.x, corner.y);
  await page.mouse.down();
  await page.mouse.move(corner.x, corner.y + 2 * metre, { steps: 8 });
  const [x = 0, y = 0] = (await room.places())[0] ?? [];
  const [wasX = 0, wasY = 0] = before.places[0] ?? [];
  // Lower, and a little to the left since the wall turned around its left end.
  expect(y).toBeGreaterThan(wasY + metre / 3);
  expect(x).toBeLessThanOrEqual(wasX + metre / 10);
  await expect(page.locator(".opening")).toHaveCount(1);
  await room.dropAndUndo(before, room.places);
});

test("an opening is drawn with its wall at every step of a drag", async ({ page }) => {
  const room = await open(page);
  await room.window(3_000);
  await room.grab(7_000, TOP);
  for (let y = 200; y <= 3_000; y += 400) {
    await room.move(7_000, y, 1);
    const apart = await page.evaluate(() => {
      const hole = document.querySelector(".opening .hole")?.getBoundingClientRect();
      const wall = document.querySelector(".wall.selected")?.getBoundingClientRect();
      return hole && wall ? Math.abs(hole.y + hole.height / 2 - wall.y - wall.height / 2) : Number.NaN;
    });
    expect(apart).toBeLessThan(1);
  }
  await room.drop();
});

/** The same, with a wardrobe of 150 by 60 cm that nothing else is selected with. */
async function openWithWardrobe(page: Page, x: number, y: number, partition?: number) {
  const room = await open(page);
  if (partition !== undefined) await room.partition(partition);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Furnish").click();
  await button("Bedroom").click();
  await page.locator(".kind").getByRole("button", { name: "Wardrobe" }).first().click();
  await room.move(x, y);
  await room.click(x, y);
  for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
  await expect(page.locator(".selected, .panel")).toHaveCount(0);
  const wardrobe = page.locator(".piece");
  /** Its middle and its angle in the plan, and its size. */
  const place = async () => {
    const [, left, top, angle] = /translate\((\S+) (\S+)\) rotate\((\S+)\)/.exec((await wardrobe.getAttribute("transform")) ?? "") ?? [];
    const body = wardrobe.locator(".body");
    return { x: Number(left), y: Number(top), angle: Number(angle), size: [await body.getAttribute("width"), await body.getAttribute("height")] };
  };
  const [walls, start] = [await room.walls(), await place()];
  return {
    ...room,
    place,
    start,
    dropAndUndo: async () => {
      await room.drop();
      const dropped = await place();
      await room.undo.click();
      expect(await room.walls()).toEqual(walls);
      expect(await place()).toEqual(start);
      await expect(room.undo).toBeEnabled();
      await room.redo.click();
      expect(await place()).toEqual(dropped);
      room.expectNoSurprise();
    },
  };
}

test("furniture 1. a wardrobe stays where it is when the wall behind it is dragged away", async ({ page }) => {
  const room = await openWithWardrobe(page, 9_650, 4_000);
  expect(room.start).toMatchObject({ x: 9_700, angle: 90 });
  await room.grab(10_150, 1_000);
  await room.move(11_150, 1_000);
  await expect(room.total).toHaveText("88.0 m²");
  expect(await room.place()).toEqual(room.start);
  await room.dropAndUndo();
});

test("furniture 2 and 3. a wall moves a wardrobe aside by what is needed, and it comes back in the same gesture", async ({ page }) => {
  const room = await openWithWardrobe(page, 9_650, 4_000);
  await room.grab(10_150, 1_000);
  await room.move(8_150, 1_000);
  await expect(room.total).toHaveText("64.0 m²");
  expect(await room.place()).toEqual({ ...room.start, x: 7_700 });
  await room.move(10_150, 1_000);
  await expect(room.total).toHaveText("80.0 m²");
  expect(await room.place()).toEqual(room.start);
  await room.move(6_150, 1_000);
  expect(await room.place()).toEqual({ ...room.start, x: 5_700 });
  await room.dropAndUndo();
});

test("furniture 4. a partition goes past a wardrobe, which is then in the other room at its own place", async ({ page }) => {
  const room = await openWithWardrobe(page, 6_000, 4_000, 3_000);
  await room.grab(3_000, 1_000);
  await room.move(5_500, 1_000);
  // On its right, at first.
  expect((await room.place()).x).toBeGreaterThan(room.start.x);
  await room.move(6_500, 1_000);
  expect((await room.place()).x).toBeLessThan(room.start.x);
  await room.move(8_500, 1_000);
  expect(await room.place()).toEqual(room.start);
  await expect(room.reason).toHaveCount(0);
  await room.dropAndUndo();
});

test("furniture 5. without space left, the wall stops and the label names the wardrobe", async ({ page }) => {
  const room = await openWithWardrobe(page, 9_650, 4_000);
  await room.grab(10_150, 1_000);
  await room.move(400, 1_000);
  await expect(room.reason).toHaveText("No space for the wardrobe");
  await expect(room.reason).toBeInViewport({ ratio: 1 });
  await expect(room.total).toHaveText("4.8 m²");
  const [walls, place] = [await room.walls(), await room.place()];
  await room.move(-2_500, 1_000);
  await expect(room.reason).toHaveText("No space for the wardrobe");
  expect([await room.walls(), await room.place()]).toEqual([walls, place]);
  await room.move(5_150, 1_000);
  await expect(room.reason).toHaveCount(0);
  expect(await room.place()).toEqual({ ...room.start, x: 4_700 });
  await room.dropAndUndo();
});
