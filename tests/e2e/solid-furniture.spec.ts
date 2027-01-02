// Moving furniture in 3D with real gestures: story 3 of the 3D view.
import { type Page, expect, test } from "@playwright/test";
import { type Plan, readProject, writeProject } from "../../src/core";
import type { PullAxis } from "../../src/editor/pulling";
import { type Arrow, arrowsOf } from "../../src/editor/solid/arrows";
import { cameraOutside, toScreen } from "../../src/editor/solid/viewpoint";
import { TOP, homeOf, partitioned, pieceOf, rectangle, withOpening, withPiece } from "../core/build";
import { openSolid } from "./solid-on-screen";

const sofa = { kind: "sofa", width: 2_000, depth: 900, height: 800 } as const;
const cabinet = { kind: "wall-cabinet", width: 600, depth: 350, height: 700, aboveFloor: 1_400 } as const;
const given = withPiece(withPiece(withPiece(withOpening(partitioned(), "w", TOP, 7_500), "s", 7_000, 4_500, sofa), "c", 1_500, 175, cabinet), "t", 9_200, 3_000, { kind: "wardrobe", angle: 270 });

async function open(page: Page, plan: Plan = given) {
  const solid = await openSolid(page, plan);
  const camera = cameraOutside(solid.first, solid.size);
  const arrow = (axis: PullAxis) => page.locator(`[data-arrow="${axis}"]`);
  const where = (id: string, axis: PullAxis, now = plan): Arrow => {
    const found = arrowsOf(camera, now, id).find((one) => one.axis === axis);
    if (!found) throw new Error(`${id} has no arrow for ${axis}.`);
    return found;
  };
  const take = async (id: string, axis: PullAxis, now = plan) => {
    const found = where(id, axis, now);
    // Near its tip.
    const at = { x: found.tip.x * 0.9 + found.start.x * 0.1, y: found.tip.y * 0.9 + found.start.y * 0.1 };
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    return { found, at };
  };
  return {
    ...solid,
    arrow,
    where,
    arrows: page.locator("[data-arrow]"),
    toolbar: page.locator(".selection-toolbar"),
    words: page.locator("[data-arrow] text"),
    take,
    select: async (place: readonly [number, number, number]) => {
      const { x, y } = solid.at(solid.first, place);
      await page.mouse.click(x, y);
    },
    /** Takes the arrow, and goes so many millimetres along it, towards its tip. */
    pull: async (id: string, axis: PullAxis, by: number, now = plan) => {
      const { found, at } = await take(id, axis, now);
      const from = toScreen(camera, found.through);
      const [x, up, y] = found.through;
      const to = toScreen(camera, [x + found.direction[0] * by, up + found.direction[1] * by, y + found.direction[2] * by]);
      await page.mouse.move(at.x + (to.x - from.x), at.y + (to.y - from.y), { steps: 8 });
      return found;
    },
    drop: () => page.mouse.up(),
    /** The plan as it would be saved. */
    saved: async (): Promise<Plan> => {
      const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("ControlOrMeta+Shift+s")]);
      const reading = readProject(await (await import("node:fs/promises")).readFile(await download.path(), "utf8"));
      const floor = "home" in reading ? reading.home.floors[0] : undefined;
      if (!floor) throw new Error("It wasn't saved.");
      return floor.plan;
    },
  };
}

// Without access to files, saving gives a copy that a test can read.
test.beforeEach(({ page }) => page.addInitScript(() => Reflect.deleteProperty(window, "showSaveFilePicker")));

test("1. a click gives three arrows, and each moves the piece along its line only", async ({ page }) => {
  const room = await open(page);
  await expect(room.arrows).toHaveCount(0);
  await room.select([7_000, 400, 4_700]);
  await expect(room.arrows).toHaveCount(3);
  const before = await page.locator("[data-arrow] .head").evaluateAll((all) => all.map((path) => path.getAttribute("d")));
  for (const axis of ["width", "depth", "up"] as const) {
    const { tip } = room.where("s", axis);
    expect(before.some((path) => path?.startsWith(`M${tip.x.toFixed(1)} ${tip.y.toFixed(1)}L`)), axis).toBe(true);
  }
  await room.pull("s", "depth", 1_000);
  await expect(room.arrows).toHaveCount(1);
  await expect(room.words).toHaveText(/^\d+ cm$/);
  await expect(room.toolbar).toHaveCount(0);
  await room.drop();
  await expect(room.arrows).toHaveCount(3);
  await expect(room.toolbar).toHaveCount(1);
  // The viewpoint is where it was.
  await room.expectSeen(room.first, given);
  const moved = pieceOf(await room.saved(), "s");
  expect(moved).toMatchObject({ x: 7_000, angle: 0, aboveFloor: 0 });
  expect(moved.y).toBeGreaterThan(5_300);
  expect(moved.y).toBeLessThan(5_700);
  room.expectNoSurprise();
});

test("2. it lines up with a wall, with a guide, and not with Alt", async ({ page }) => {
  const room = await open(page);
  await room.select([7_000, 400, 4_700]);
  // The wall begins at 4,035 mm.
  const { way } = room.where("s", "width");
  expect(way).toBe(-1);
  const { found, at } = await room.take("s", "width");
  const camera = cameraOutside(room.first, room.size);
  const [x, up, y] = found.through;
  const [from, to] = [toScreen(camera, found.through), toScreen(camera, [x - 1_900, up, y])];
  const near = { x: at.x + to.x - from.x, y: at.y + to.y - from.y };
  const guide = page.locator(".solid-marks .guide");
  await page.mouse.move(near.x, near.y, { steps: 8 });
  await expect(guide).toHaveCount(1);
  await page.keyboard.down("Alt");
  await page.mouse.move(near.x + 1, near.y);
  await expect(guide).toHaveCount(0);
  await page.keyboard.up("Alt");
  await page.mouse.move(near.x, near.y);
  await expect(guide).toHaveCount(1);
  await room.drop();
  expect(pieceOf(await room.saved(), "s")).toMatchObject({ x: 5_035, y: 4_500 });
  room.expectNoSurprise();
});

test("3. without space it stays at the last place with a reason, and follows again", async ({ page }) => {
  const room = await open(page);
  await room.select([7_000, 400, 4_700]);
  const { at } = await room.take("s", "depth");
  const words = page.locator(".hint.reason");
  await page.mouse.move(at.x + 260, at.y + 330, { steps: 6 });
  await expect(words).toHaveText("No space here for the sofa");
  await page.mouse.move(at.x + 20, at.y + 30, { steps: 6 });
  await expect(words).toHaveCount(0);
  await room.drop();
  await expect(room.room.undo).toBeEnabled();
  room.expectNoSurprise();
});

test("4. letting go is one step, and Escape takes it back", async ({ page }) => {
  const room = await open(page);
  await room.select([7_000, 400, 4_700]);
  await room.pull("s", "depth", 800);
  await page.keyboard.press("Escape");
  await expect(room.arrows).toHaveCount(3);
  await page.mouse.move(600, 300);
  await room.drop();
  await expect(room.room.undo).toBeDisabled();
  await room.pull("s", "depth", 800);
  await room.drop();
  await expect(room.room.undo).toHaveAttribute("title", /Move piece/);
  await room.room.undo.click();
  await expect(room.room.undo).toBeDisabled();
  expect(await room.saved()).toEqual(given);
  room.expectNoSurprise();
});

test("5. in front of a window, both are marked during the pull, with the reason", async ({ page }) => {
  const plan = withPiece(withOpening(rectangle, "w", TOP, 5_000), "s", 2_500, 300, { kind: "wardrobe", width: 1_000 });
  const room = await open(page, plan);
  await room.select([2_500, 1_500, 600]);
  await expect(page.locator(".covering-sign")).toHaveCount(0);
  const { way } = room.where("s", "width");
  await room.pull("s", "width", 2_400 * way);
  await expect(page.locator(".covering-sign")).toHaveCount(2);
  await expect(page.locator(".hint.care")).toContainText("window");
  await room.drop();
  await expect(page.locator(".covering-sign")).toHaveCount(2);
  room.expectNoSurprise();
});

test("6. dragging on a wall, a window or the piece itself turns the view, and moves nothing", async ({ page }) => {
  const room = await open(page);
  await room.select([7_000, 400, 4_700]);
  // Besides the arrows, on the sofa, a wall and a window.
  for (const place of [[7_800, 300, 4_800], [9_000, 1_800, 35], [7_500, 1_500, 35]] as const) {
    const tip = () => page.locator('[data-arrow="up"] .head').getAttribute("d");
    const before = await tip();
    const { x, y } = room.at(room.first, place);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y, { steps: 4 });
    await expect(room.words).toHaveCount(0);
    await page.mouse.move(x, y, { steps: 4 });
    await room.drop();
    expect(await tip(), place.join()).toBe(before);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y, { steps: 4 });
    expect(await tip(), place.join()).not.toBe(before);
    await page.mouse.move(x, y, { steps: 4 });
    await room.drop();
  }
  await expect(room.room.undo).toBeDisabled();
  expect(await room.saved()).toEqual(given);
  room.expectNoSurprise();
});

test("7. the arrow that goes up changes the height only, and stops at the ceiling", async ({ page }) => {
  const room = await open(page);
  await room.select([1_500, 1_700, 350]);
  await room.pull("c", "up", 100);
  await expect(room.words).toHaveText(/^1\d\d cm above the floor$/);
  await room.drop();
  const raised = await room.saved();
  expect(pieceOf(raised, "c")).toMatchObject({ x: 1_500, y: 175 });
  expect(pieceOf(raised, "c").aboveFloor).toBeGreaterThan(1_450);
  await room.pull("c", "up", 1_500, raised);
  await expect(room.words).toHaveText("180 cm above the floor");
  await expect(page.locator(".hint.reason")).toHaveText("The ceiling is in the way");
  await room.drop();
  room.expectNoSurprise();
});

test("arrows lie over walls, and never over the toolbar", async ({ page }) => {
  const room = await open(page);
  for (const place of [[7_000, 400, 4_700], [1_500, 1_700, 350], [9_200, 1_900, 3_000]] as const) {
    await room.select(place);
    await expect(room.toolbar).toHaveCount(1);
    const bar = await room.toolbar.boundingBox();
    if (!bar) throw new Error("There is no toolbar.");
    for (const arrow of await room.arrows.all()) {
      const box = await arrow.locator(".head").boundingBox();
      if (!box) throw new Error("There is no arrow.");
      const isApart = box.x > bar.x + bar.width || box.x + box.width < bar.x || box.y > bar.y + bar.height || box.y + box.height < bar.y;
      expect(isApart, place.join()).toBe(true);
    }
  }
  room.expectNoSurprise();
});

test("a project that was changed by pulling opens again as it was", async ({ page }) => {
  const room = await open(page);
  await room.select([7_000, 400, 4_700]);
  await room.pull("s", "depth", 700);
  await room.drop();
  const plan = await room.saved();
  const reading = readProject(writeProject(homeOf(plan)));
  expect("home" in reading && reading.home.floors[0]?.plan).toEqual(plan);
});
