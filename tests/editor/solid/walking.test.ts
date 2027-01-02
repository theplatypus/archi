// Standing and walking in the home. See FR-025 to FR-027 of the 3D view.
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Plan, type Point, add, computed, contains, distance, distanceToSegment, edgesOf, homeOf, levelsIn, scale, subtract } from "../../../src/core";
import { placesOn } from "../../../src/editor/openings";
import { type Inside, canEnter, canStand, enter, eyesAt, walk } from "../../../src/editor/solid/walking";
import { act, anyAction, nothingSeen, plans } from "../../core/random-actions";
import { BOTTOM, OneFloor, TOP, partitioned, rectangle, withLevels, withOpening, withPiece, withStep, withWall } from "../../core/build";

import { sceneOfPlan } from "./reading";

const CEILING = 2_500;
/** The turns that look up, right, down and left on the plan. */
const [UP, RIGHT, DOWN, LEFT] = [0, 90, 180, 270];
const walked = (plan: Plan, at: readonly [number, number], turn: number, ahead: number, aside = 0): Point =>
  walk(plan, sceneOfPlan(homeOf(plan)).box, enter({ x: at[0], y: at[1] }, turn), { ahead, aside }).at;

const fromWall = (plan: Plan, id: string, at: Point) => {
  const points = computed(plan).walls.get(id)?.points ?? [];
  return contains(points, at) ? 0 : Math.min(...points.map((a, i) => distanceToSegment(at, a, points[(i + 1) % points.length] ?? a)));
};

describe("walking", () => {
  test("goes where one looks, and aside", () => {
    expect(walked(rectangle, [5_000, 4_000], UP, 1_000)).toMatchObject({ x: expect.closeTo(5_000, 3) as number, y: expect.closeTo(3_000, 3) as number });
    expect(walked(rectangle, [5_000, 4_000], RIGHT, 1_000)).toMatchObject({ x: expect.closeTo(6_000, 3) as number, y: expect.closeTo(4_000, 3) as number });
    expect(walked(rectangle, [5_000, 4_000], UP, 0, 1_000)).toMatchObject({ x: expect.closeTo(6_000, 3) as number, y: expect.closeTo(4_000, 3) as number });
    expect(walked(rectangle, [5_000, 4_000], DOWN, -1_000, -500)).toMatchObject({ x: expect.closeTo(5_500, 3) as number, y: expect.closeTo(3_000, 3) as number });
  });

  test("stops 20 cm before walls, from both sides, and before windows", () => {
    const plan = withOpening(partitioned(), "w", TOP, 7_000);
    expect(fromWall(plan, "p", walked(plan, [7_000, 4_000], LEFT, 9_000))).toBeCloseTo(200, 0);
    expect(fromWall(plan, "p", walked(plan, [2_000, 4_000], RIGHT, 9_000))).toBeCloseTo(200, 0);
    expect(fromWall(plan, TOP, walked(plan, [7_000, 4_000], UP, 9_000))).toBeCloseTo(200, 0);
  });

  test("slides along a wall, and stays in a corner", () => {
    const at = walked(rectangle, [5_000, 2_000], 45, 4_000);
    expect(fromWall(rectangle, TOP, at)).toBeCloseTo(200, 0);
    expect(at.x).toBeGreaterThan(7_000);
    const corner = walked(rectangle, [5_000, 2_000], 45, 20_000);
    for (const wall of ["w1", "w2"]) expect(fromWall(rectangle, wall, corner)).toBeCloseTo(200, 0);
  });

  test("slides along a slanted wall", () => {
    const plan = withWall(rectangle, "s", [3_000, 7_000], [8_000, 2_000], { thickness: 100 });
    const at = walked(plan, [3_500, 3_000], RIGHT, 5_000);
    expect(fromWall(plan, "s", at)).toBeGreaterThan(199);
    expect(at.y).toBeLessThan(2_900);
  });

  test("goes around the end of a wall that stands free", () => {
    const plan = withWall(rectangle, "f", [3_000, 4_000], [6_000, 4_000], { thickness: 100 });
    const at = walked(plan, [6_100, 6_000], UP, 4_000);
    expect(at.y).toBeLessThan(3_000);
  });

  test("goes through doors and plain openings, narrow ones too, and out of the home", () => {
    for (const kind of ["door", "plain"] as const) {
      for (const width of [300, 400, 600, 900]) {
        const plan = withOpening(partitioned(), "o", "p", 4_000, kind, width);
        expect(walked(plan, [6_000, 4_000], LEFT, 4_000).x, `${kind} of ${width}`).toBeCloseTo(2_000, 0);
      }
    }
    expect(walked(withOpening(rectangle, "o", BOTTOM, 5_000, "door"), [5_000, 4_000], DOWN, 6_000).y).toBeCloseTo(10_000, 0);
  });

  test("is led into a door by its sides, and doesn't pass beside it", () => {
    const plan = withOpening(partitioned(), "o", "p", 4_000, "door");
    expect(walked(plan, [6_000, 4_400], LEFT, 4_000).x).toBeLessThan(3_700);
    expect(fromWall(plan, "p", walked(plan, [6_000, 5_500], LEFT, 4_000))).toBeCloseTo(200, 0);
  });

  test("isn't stopped by furniture, nor by a step, however high it is", () => {
    const plan = withLevels(withPiece(withStep(rectangle, "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), "f", 3_000, 4_000, { kind: "wardrobe" }), [8_000, 4_000, 2_000]);
    expect(walked(plan, [1_000, 4_000], RIGHT, 7_000)).toMatchObject({ x: expect.closeTo(8_000, 0) as number, y: expect.closeTo(4_000, 0) as number });
  });

  test("doesn't get lost outside", () => {
    const plan = withOpening(rectangle, "o", BOTTOM, 5_000, "door");
    const { to } = sceneOfPlan(homeOf(plan)).box;
    expect(walked(plan, [5_000, 4_000], DOWN, 90_000).y).toBeCloseTo(to[2] + 4_000, 0);
  });
});

test("one can go into a room, but not outside, in a wall, or too near to one", () => {
  const plan = partitioned();
  expect(canEnter(plan, { x: 2_000, y: 4_000 })).toBe(true);
  expect(canEnter(plan, { x: 4_000, y: 4_000 })).toBe(false);
  expect(canEnter(plan, { x: 4_200, y: 4_000 })).toBe(false);
  expect(canEnter(plan, { x: -3_000, y: 4_000 })).toBe(false);
  expect(canStand(plan, { x: -3_000, y: 4_000 })).toBe(true);
});

describe("the eyes", () => {
  const plan = withLevels(withStep(rectangle, "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 300]);

  test("are 160 cm above the level where one stands", () => {
    expect(eyesAt(plan, CEILING, { x: 2_000, y: 4_000 })).toBeCloseTo(1_600, 6);
    expect(eyesAt(plan, CEILING, { x: 8_000, y: 4_000 })).toBeCloseTo(1_900, 6);
  });

  test("stay 12 cm under a low ceiling", () => {
    expect(eyesAt(plan, 1_500, { x: 2_000, y: 4_000 })).toBeCloseTo(1_380, 6);
    const low = withLevels(withStep(rectangle, "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 0, 1_200]);
    expect(eyesAt(low, CEILING, { x: 8_000, y: 4_000 })).toBeCloseTo(1_080, 6);
  });

  test("rise little by little on a step", () => {
    const heights = Array.from({ length: 81 }, (_, i) => eyesAt(plan, CEILING, { x: 4_600 + i * 10, y: 4_000 }));
    for (const [i, height] of heights.entries()) {
      const rise = height - (heights[i - 1] ?? height);
      expect(rise).toBeGreaterThanOrEqual(-0.001);
      expect(rise).toBeLessThan(40);
    }
    expect(heights[0]).toBeCloseTo(1_600, 6);
    expect(heights.at(-1)).toBeCloseTo(1_900, 6);
  });

  test("keep their height in a door through a thick wall, and outside", () => {
    const door = withOpening(partitioned(), "o", "p", 4_000, "door");
    expect(eyesAt(door, CEILING, { x: 4_000, y: 4_000 })).toBeCloseTo(1_600, 6);
    expect(eyesAt(door, CEILING, { x: -3_000, y: 4_000 })).toBeCloseTo(1_600, 6);
  });
});

/** Worked out in another way than the one that is tested. */
function crosses(plan: Plan, a: Point, b: Point): string | undefined {
  for (const { wall, points } of computed(plan).walls.values()) {
    const { on, direction } = placesOn(plan, wall);
    const along = (p: Point) => (p.x - on(0, 0).x) * direction.x + (p.y - on(0, 0).y) * direction.y;
    const isInDoor = (p: Point) => [...plan.openings.values()].some((one) => one.wall === wall && one.kind !== "window" && along(p) >= edgesOf(one).from && along(p) <= edgesOf(one).to);
    for (let i = 0; i <= 10; i++) {
      const p = add(a, scale(subtract(b, a), i / 10));
      if (contains(points, p) && !isInDoor(p)) return wall;
    }
  }
  return undefined;
}

test("1,000 random walks never lead through a wall", async () => {
  const seen = { walks: 0, stopped: 0, rooms: 0 };
  const moves = fc.array(fc.record({ door: fc.option(fc.nat()), turn: fc.integer({ min: 0, max: 359 }), ahead: fc.integer({ min: -40, max: 80 }), aside: fc.integer({ min: -30, max: 30 }) }), { minLength: 5, maxLength: 12 });
  await fc.assert(
    fc.property(fc.constantFrom(...plans), fc.array(anyAction, { maxLength: 10 }), fc.nat(), moves, (given, actions, room, turns) => {
      const session = new OneFloor(given);
      for (const action of actions) act(session, action, nothingSeen());
      const { plan } = session;
      const starts = levelsIn(plan).map(({ room: { labelAt } }) => labelAt).filter((at) => canEnter(plan, at));
      const start = starts[room % (starts.length || 1)];
      if (!start) return;
      seen.walks += 1;
      const { box } = sceneOfPlan(homeOf(plan));
      let inside: Inside = enter(start, 0);
      const first = computed(plan).rooms.findIndex(({ outline }) => contains(outline, start));
      const doors = [...plan.openings.values()].filter(({ kind }) => kind !== "window").map(({ wall, at }) => placesOn(plan, wall).on(at, 0));
      for (const { door, turn: any, ahead: far, aside: beside } of turns) {
        // Some walk straight to a door and on behind it.
        const to = door === null ? undefined : doors[door % (doors.length || 1)];
        const turn = to ? (Math.atan2(to.x - inside.at.x, inside.at.y - to.y) * 180) / Math.PI : any;
        const [ahead, aside] = to ? [90, 0] : [far, beside];
        // By steps that are shorter than the tested ones, so that no wall is jumped over.
        for (let i = 0; i < 60; i++) {
          const next = walk(plan, box, { ...inside, turn }, { ahead: ahead / 2, aside: aside / 2 });
          expect(crosses(plan, inside.at, next.at)).toBeUndefined();
          expect(distance(next.at, inside.at)).toBeLessThanOrEqual(Math.hypot(ahead, aside) + 0.1);
          if (next.at === inside.at) seen.stopped += 1;
          inside = { ...next, turn };
        }
      }
      if (computed(plan).rooms.findIndex(({ outline }) => contains(outline, inside.at)) !== first) seen.rooms += 1;
    }),
    { numRuns: 1_200 },
  );
  // So that it can't pass on walks that went nowhere.
  expect(seen.walks).toBeGreaterThan(1_000);
  expect(seen.stopped).toBeGreaterThan(100);
  expect(seen.rooms).toBeGreaterThan(20);
}, 120_000);
