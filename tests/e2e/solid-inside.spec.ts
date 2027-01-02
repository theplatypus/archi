// Standing in a room with real gestures: story 6 of the 3D view.
import { type Page, expect, test } from "@playwright/test";
import type { Plan, Point } from "../../src/core";
import { COLOURS } from "../../src/editor/solid/colours";
import type { Place } from "../../src/editor/solid/shapes";
import { type Outside, cameraFrom, lookedAround, poseInside, toScreen, turnedBy } from "../../src/editor/solid/viewpoint";
import { type Inside, enter, eyesAt } from "../../src/editor/solid/walking";
import { BOTTOM, TOP, partitioned, withLevels, withOpening, withPiece, withStep } from "../core/build";
import { colourOnScreen, looksSame, openSolid, rgb, settledAfter } from "./solid-on-screen";

const distanceOf = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((value, i) => Math.abs(value - (b[i] ?? NaN))));
const CEILING = 2_500;
const given = withPiece(withOpening(withOpening(partitioned(), "w", TOP, 7_000), "d", "p", 4_000, "door"), "s", 8_500, 2_000, { kind: "sofa", width: 2_000, depth: 900, height: 800 });
const named: Plan = { ...given, rooms: [{ name: "Kitchen", x: 2_000, y: 4_000 }] };

async function open(page: Page, plan: Plan = given) {
  const solid = await openSolid(page, plan);
  const cameraOf = (inside: Inside) => cameraFrom(poseInside(inside, eyesAt(plan, CEILING, inside.at), solid.size), solid.size);
  const see = (inside: Inside, place: Place) => toScreen(cameraOf(inside), place);
  return {
    ...solid,
    see,
    /** Where the home is seen from, as far as the page tells. */
    status: page.getByRole("status").filter({ hasText: /You are in|You are outside|from outside again/ }),
    /** That there is something everywhere one looks: no sky. */
    expectClosed: async () => {
      for (const x of [200, 500, 800, 1_100]) for (const y of [100, 250, 400, 600]) {
        const found = await colourOnScreen(page, x, y);
        expect(distanceOf(found, rgb(COLOURS.sky)), `${x}, ${y} is ${found.join()}`).toBeGreaterThan(4);
      }
    },
    point: async ({ x, y }: Point, outside: Outside = solid.first, up = 0) => {
      const to = solid.at(outside, [x, up, y]);
      await page.mouse.move(to.x, to.y);
      return to;
    },
    enter: async (at: Point, outside: Outside = solid.first, up = 0): Promise<Inside> => {
      await solid.button("Go inside").click();
      const to = solid.at(outside, [at.x, up, at.y]);
      await page.mouse.click(to.x, to.y);
      await expect(solid.button("Go out")).toBeVisible();
      return enter(at, outside.turn);
    },
    drag: async (by: Point, button: "left" | "right" = "left") => {
      const from = { x: by.x > 0 ? 200 : 1_100, y: 300 };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down({ button });
      await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 5 });
      await page.mouse.up({ button });
    },
  };
}

test("1. shows the room from where one clicks, with all its walls and its ceiling, and Escape leads back to the same view", async ({ page }) => {
  const solid = await open(page);
  const spot = page.locator(".spot");
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.mouse.move(700, 320, { steps: 4 });
  await page.mouse.up();
  const outside = turnedBy(solid.first, { x: 60, y: 20 }, "home-follows", solid.box());
  await solid.expectSeen(outside, given);

  await solid.button("Go inside").click();
  await expect(solid.button("Go inside")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Point at the floor of a room")).toBeVisible();
  // Outside the home there is nowhere to stand.
  await solid.point({ x: 13_000, y: 4_000 }, outside);
  await expect(page.getByText("Point at the floor of a room")).toBeVisible();
  await expect(spot).toHaveCount(0);
  await expect(solid.view).toHaveCSS("cursor", "not-allowed");
  await solid.point({ x: 7_000, y: 5_000 }, outside);
  await expect(page.getByText("Click to stand here. Esc to cancel")).toBeVisible();
  await expect(spot).toHaveCount(1);
  await expect(solid.view).toHaveCSS("cursor", "pointer");

  await page.mouse.down();
  await page.mouse.up();
  await expect(solid.status).toHaveText("You are in Room");
  await expect(spot).toHaveCount(0);
  await solid.expectClosed();
  for (let i = 0; i < 3; i++) {
    await solid.drag({ x: 640, y: 0 });
    await solid.expectClosed();
  }
  // Up to the ceiling.
  await solid.drag({ x: 0, y: 350 });
  await solid.expectClosed();
  for (const name of ["Zoom in", "Zoom out"]) await expect(solid.button(name)).toBeDisabled();
  await expect(page.getByRole("slider")).toBeDisabled();

  await page.keyboard.press("Escape");
  await expect(solid.button("Go inside")).toBeVisible();
  await expect(solid.status).toHaveText("You see the home from outside again");
  await solid.expectSeen(outside, given);
  solid.expectNoSurprise();
});

test("2. dragging looks around in the direction of the user's settings, and only that", async ({ page }) => {
  const solid = await open(page);
  let inside = await solid.enter({ x: 7_000, y: 5_500 });
  // The cursor tells whether the back of the sofa is where it has to be.
  const expectSofa = async (now: Inside) => {
    const { x, y } = solid.see(now, [8_500, 800, 1_600]);
    await page.mouse.move(x, y);
    await expect(solid.view).toHaveCSS("cursor", "pointer");
  };
  await expectSofa(inside);
  await solid.drag({ x: 120, y: 30 });
  inside = lookedAround(inside, { x: 120, y: 30 }, "home-follows");
  await expectSofa(inside);

  await page.getByRole("button", { name: /^House/ }).click();
  await page.getByRole("menuitem", { name: "Settings…" }).click();
  await page.getByRole("radio").nth(1).check();
  await page.keyboard.press("Escape");
  await solid.drag({ x: 120, y: 30 });
  await expectSofa(lookedAround(inside, { x: 120, y: 30 }, "viewpoint-follows"));
  solid.expectNoSurprise();
});

test("2. the keyboard, the wheel and a drag with the right button walk, and the view says which keys", async ({ page }) => {
  const solid = await open(page, named);
  const view = () => page.screenshot({ clip: { x: 130, y: 110, width: 1_000, height: 530 } });
  await solid.enter({ x: 7_000, y: 5_500 });
  await expect(solid.view).toHaveAccessibleName("3D view from inside. Arrow keys turn and walk, Shift and arrow keys step aside, Escape leads out");
  await solid.view.focus();
  let before = await view();
  for (const act of [
    () => page.keyboard.press("ArrowUp"),
    () => page.keyboard.press("ArrowDown"),
    () => page.keyboard.press("ArrowLeft"),
    () => page.keyboard.press("Shift+ArrowRight"),
    () => page.mouse.wheel(0, -100),
    () => page.mouse.wheel(60, 0),
    () => solid.drag({ x: 0, y: 60 }, "right"),
  ]) {
    await act();
    before = await settledAfter(page, before, view);
  }
  // Zooming isn't possible, and nothing was selected.
  await page.keyboard.press("+");
  expect(await looksSame(page, await view(), before)).toBe(true);
  await expect(page.locator(".selection-toolbar")).toHaveCount(0);
  solid.expectNoSurprise();
});

test("3. walls stop the user, and a door leads into the next room", async ({ page }) => {
  const solid = await open(page, named);
  const ahead = (millimetres: number) => page.mouse.wheel(0, -millimetres / 5);
  // First where there is no door, then in front of it.
  for (const [y, room] of [[6_500, "Room"], [4_000, "Kitchen"]] as const) {
    const { turn } = await solid.enter({ x: 6_000, y });
    await expect(solid.status).toHaveText("You are in Room");
    // To the left of the plan.
    for (let i = 0; i < 2; i++) await solid.drag({ x: (turn + 90) / 0.14 / 2, y: 0 });
    await ahead(4_000);
    await expect(solid.status).toHaveText(`You are in ${room}`);
    await ahead(20_000);
    await expect(solid.status).toHaveText(`You are in ${room}`);
    await ahead(-20_000);
    await expect(solid.status).toHaveText("You are in Room");
    await page.keyboard.press("Escape");
  }
  solid.expectNoSurprise();
});

test("4. Go out, Fit and 2D lead out too, and Escape only ends choosing when nobody is inside yet", async ({ page }) => {
  const solid = await open(page);
  await solid.button("Go inside").click();
  await page.keyboard.press("Escape");
  await expect(solid.button("Go inside")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Point at the floor of a room")).toHaveCount(0);

  await solid.enter({ x: 7_000, y: 5_000 });
  await solid.button("Go out").click();
  await solid.expectSeen(solid.first, given);
  await solid.enter({ x: 7_000, y: 5_000 });
  await solid.button("Fit").click();
  await solid.expectSeen(solid.first, given);
  await solid.enter({ x: 7_000, y: 5_000 });
  await solid.button("2D").click();
  await expect(solid.button("Go out")).toHaveCount(0);
  await solid.button("3D").click();
  await expect(solid.button("Go inside")).toBeVisible();
  await solid.expectSeen(solid.first, given);
  solid.expectNoSurprise();
});

test("a click inside selects, without arrows, and the settings work", async ({ page }) => {
  const solid = await open(page);
  const inside = await solid.enter({ x: 7_000, y: 5_500 });
  const { x, y } = solid.see(inside, [8_500, 800, 1_600]);
  await page.mouse.click(x, y);
  await expect(page.locator(".selection-toolbar")).toBeVisible();
  await expect(page.locator("[data-arrow]")).toHaveCount(0);
  await page.locator(".selection-toolbar").getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".selection-toolbar")).toHaveCount(0);
  await expect(solid.button("Go out")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(solid.button("Go out")).toBeVisible();
  solid.expectNoSurprise();
});

test("a raised level is found under the pointer, and one stands on it", async ({ page }) => {
  const plan = withLevels(withStep(partitioned(2_000), "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 600]);
  const solid = await open(page, plan);
  await solid.enter({ x: 8_000, y: 4_000 }, solid.first, 600);
  solid.expectNoSurprise();
});
