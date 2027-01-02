// What a test needs to look at the home in 3D. The viewpoint isn't told by the page: the test works it out with the same functions, and the picture shows
// whether it is right.
import { type Page, expect } from "@playwright/test";
import { type Home, type Plan, endsOf, floorOf, homeOf, writeProject } from "../../src/core";
import { COLOURS, type Colour, partsOfColour } from "../../src/editor/solid/colours";
import { wallsInTheWay } from "../../src/editor/solid/looking";
import { type Scene, sceneOf } from "../../src/editor/solid/scene";
import type { Place } from "../../src/editor/solid/shapes";
import { type Outside, cameraOutside, fitOutside, toScreen } from "../../src/editor/solid/viewpoint";
import { openFile } from "./plan-on-screen";

/** The colour of a point as it is on screen. */
export async function colourOnScreen(page: Page, x: number, y: number): Promise<number[]> {
  const picture = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } });
  return page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context?.drawImage(image, 0, 0);
    return Array.from(context?.getImageData(0, 0, 1, 1).data ?? []).slice(0, 3);
  }, `data:image/png;base64,${picture.toString("base64")}`);
}

/** Pixels that browsers may smooth in another way from one picture to the next, at the edges of arrows and in shadows. */
const SMOOTHED = 30;

/** How many pixels of two pictures differ. */
const differing = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (sources) => {
      const [first, second] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          const canvas = document.createElement("canvas");
          [canvas.width, canvas.height] = [image.width, image.height];
          const context = canvas.getContext("2d");
          context?.drawImage(image, 0, 0);
          return context?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray();
        }),
      );
      if (!first || !second || first.length !== second.length) return Infinity;
      let found = 0;
      for (let i = 0; i < first.length; i += 4) if ([0, 1, 2].some((k) => Math.abs((first[i + k] ?? 0) - (second[i + k] ?? 0)) > 3)) found += 1;
      return found;
    },
    [a, b].map((picture) => `data:image/png;base64,${picture.toString("base64")}`),
  );

export const looksSame = async (page: Page, a: Buffer, b: Buffer): Promise<boolean> => a.equals(b) || (await differing(page, a, b)) <= SMOOTHED;

/** A picture that differs from the one before, once nothing in it changes any more. */
export async function settledAfter(page: Page, before: Buffer, take: () => Promise<Buffer>): Promise<Buffer> {
  let last = before;
  await expect
    .poll(async () => {
      const now = await take();
      const isSettled = (await looksSame(page, now, last)) && !(await looksSame(page, now, before));
      last = now;
      return isSettled;
    })
    .toBe(true);
  return last;
}

export const rgb = (colour: Colour) => partsOfColour(colour).map((part) => part * 255);

/** Computers round colours a little differently. */
export function expectColour(found: readonly number[], wanted: readonly number[], within = 3) {
  expect(found).toHaveLength(3);
  for (const [i, value] of found.entries()) expect(Math.abs(value - (wanted[i] ?? NaN)), `${found.join()} instead of ${wanted.join()}`).toBeLessThanOrEqual(within);
}

/** Without moving between viewpoints and without fading, so that a picture is right at once. */
export const keepStill = (page: Page) => page.emulateMedia({ reducedMotion: "reduce" });

/** Opens a project and shows it in 3D. */
export async function openSolid(page: Page, given: Plan | Home, { isStill = true } = {}) {
  const home = "floors" in given ? given : homeOf(given);
  if (isStill) await keepStill(page);
  const problems: string[] = [];
  page.on("console", (message) => {
    // Without a graphics card, as on GitHub's computers, Chrome notes that taking a picture for a test is slow. Archi never reads the picture.
    if (/GL Driver Message \(OpenGL, Performance, .*GPU stall due to ReadPixels/.test(message.text())) return;
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  const room = await openFile(page, writeProject(home));
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("3D").click();
  const view = page.getByRole("application", { name: /^3D view/ });
  await expect(view).toBeVisible();

  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const size = { width, height };
  let scene: Scene = sceneOf({ home, floor: home.ground, plan: floorOf(home, home.ground).plan, ceiling: floorOf(home, home.ground).ceiling, walls: [] });
  const solid = {
    room,
    button,
    view,
    size,
    home,
    box: () => scene.box,
    first: fitOutside(scene.box, size),
    /** Another floor or another home is shown now. Gives the viewpoint that fits it. */
    show: (floor: string, now: Home = home): Outside => {
      const { plan, ceiling } = floorOf(now, floor);
      scene = sceneOf({ home: now, floor, plan, ceiling, walls: [] });
      return fitOutside(scene.box, size);
    },
    at: (outside: Outside, place: Place) => toScreen(cameraOutside(outside, size), place),
    expectAt: async (outside: Outside, place: Place, colour: Colour, within?: number) => {
      const { x, y } = solid.at(outside, place);
      await expect.poll(async () => close(await colourOnScreen(page, x, y), rgb(colour), within), { message: `${place.join()} is ${colour}` }).toBe(true);
    },
    /** That the picture is seen from there: the dark tops of its outer walls are where they have to be. */
    expectSeen: async (outside: Outside, plan: Plan = floorOf(home, home.ground).plan) => {
      // Also those that only stay faded because they were.
      const faded = wallsInTheWay(plan, cameraOutside(outside, size).eye, new Set(plan.walls.keys()));
      const tops = [...plan.walls.values()]
        .filter(({ id, kind }) => kind === "wall" && !faded.has(id))
        .flatMap((wall): Place[] => {
          const [a, b] = endsOf(plan, wall);
          const out = { x: Math.sign(a.x + b.x - 10_000) * (a.x === b.x ? 150 : 0), y: Math.sign(a.y + b.y - 8_000) * (a.y === b.y ? 150 : 0) };
          return [0.15, 0.85].map((k) => [a.x + (b.x - a.x) * k + out.x, 2_500, a.y + (b.y - a.y) * k + out.y]);
        })
        .filter((place) => {
          const { x, y } = solid.at(outside, place);
          // Not under the bars.
          return x > 130 && x < width - 20 && y > 75 && y < height - 75;
        });
      expect(tops.length).toBeGreaterThan(1);
      for (const place of tops) await solid.expectAt(outside, place, COLOURS.cut);
    },
    expectNoSurprise: () => {
      room.expectNoSurprise();
      expect(problems).toEqual([]);
    },
  };
  return solid;
}

const close = (found: readonly number[], wanted: readonly number[], within = 3) => found.every((value, i) => Math.abs(value - (wanted[i] ?? NaN)) <= within);
