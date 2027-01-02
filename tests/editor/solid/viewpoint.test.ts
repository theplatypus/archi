// The viewpoint from outside. See "Viewpoint" in data-model.md of the 3D view.
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { Box, Place } from "../../../src/editor/solid/shapes";
import { FIRST, OUTSIDE_LIMITS, type Outside, atHeight, between, cameraFrom, cameraOutside, fitOutside, followed, lookedAround, matricesOf, movedBy, poseInside, poseOutside, poseOverPlan, toScreen, turnedBy, within, zoomedTo } from "../../../src/editor/solid/viewpoint";

const home: Box = { from: [-300, 0, -300], to: [10_300, 2_500, 8_300] };
const size = { width: 1_440, height: 900 };
const first = fitOutside(home, size);
const corners = [home.from, home.to].flatMap(([x]) => [home.from, home.to].flatMap(([, up]) => [home.from, home.to].map(([, , y]): Place => [x, up, y])));

const anyOutside: fc.Arbitrary<Outside> = fc.record({
  turn: fc.double({ min: -400, max: 400, noNaN: true }),
  tilt: fc.double({ min: OUTSIDE_LIMITS.tilt.min, max: OUTSIDE_LIMITS.tilt.max, noNaN: true }),
  about: fc.tuple(fc.integer({ min: 0, max: 10_000 }), fc.integer({ min: 0, max: 2_500 }), fc.integer({ min: 0, max: 8_000 })),
  scale: fc.double({ min: OUTSIDE_LIMITS.scale.min, max: OUTSIDE_LIMITS.scale.max, noNaN: true }),
  fitted: fc.constant(false),
});
const anyPixel = fc.record({ x: fc.integer({ min: 0, max: size.width }), y: fc.integer({ min: 0, max: size.height }) });

describe("to the screen", () => {
  test("and back is the same place", async () => {
    await fc.assert(
      fc.property(anyOutside, anyPixel, fc.integer({ min: -3_000, max: 3_000 }), (outside, at, height) => {
        const camera = cameraOutside(outside, size);
        const place = atHeight(camera, at, height);
        if (!place) return;
        const seen = toScreen(camera, [place.x, height, place.y]);
        if (seen.far > 1e6) return;
        expect(seen.x).toBeCloseTo(at.x, 3);
        expect(seen.y).toBeCloseTo(at.y, 3);
      }),
    );
  });

  test("is the same as what the graphics card works out", async () => {
    await fc.assert(
      fc.property(anyOutside, fc.constantFrom(...corners), (outside, place) => {
        const camera = cameraOutside(outside, size);
        const { view, projection } = matricesOf(camera, home, -80);
        const by = (matrix: readonly number[], [a = 0, b = 0, c = 0, d = 0]: readonly number[]) => [0, 1, 2, 3].map((row) => (matrix[row] ?? 0) * a + (matrix[row + 4] ?? 0) * b + (matrix[row + 8] ?? 0) * c + (matrix[row + 12] ?? 0) * d);
        const [x = 0, y = 0, z = 0, w = 0] = by(projection, by(view, [...place, 1]));
        const seen = toScreen(camera, place);
        if (seen.far < 1) return;
        expect(((x / w + 1) / 2) * size.width).toBeCloseTo(seen.x, 3);
        expect(((1 - y / w) / 2) * size.height).toBeCloseTo(seen.y, 3);
        // All of the home that is in front of the eye is drawn, unless it is very near.
        expect(w).toBeCloseTo(seen.far, 3);
        if (seen.far > 120) expect(Math.abs(z / w)).toBeLessThanOrEqual(1);
      }),
    );
  });

  test("has what is in the middle beside the middle of the canvas, because of the panels", () => {
    const at = toScreen(cameraOutside(first, size), first.about);
    expect([at.x, at.y]).toEqual([expect.closeTo((360 + 1_180) / 2, 6), expect.closeTo((90 + 800) / 2, 6)]);
    const narrow = { width: 900, height: 700 };
    expect(toScreen(cameraOutside(fitOutside(home, narrow), narrow), fitOutside(home, narrow).about).x).toBeCloseTo((120 + 840) / 2, 6);
  });
});

describe("Fit", () => {
  test.each([[1_440, 900], [1_920, 1_080], [1_024, 700], [700, 900], [2_560, 1_300]])("shows all of the home between the panels in %i x %i", (width, height) => {
    const wanted = { width, height };
    const outside = fitOutside(home, wanted);
    const [left, right] = width <= 1_100 ? [120, width - 60] : [360, width - 260];
    const seen = corners.map((corner) => toScreen(cameraOutside(outside, wanted), corner));
    for (const { x, y } of seen) {
      expect(x).toBeGreaterThan(left - 2);
      expect(x).toBeLessThan(right + 2);
      expect(y).toBeGreaterThan(88);
      expect(y).toBeLessThan(height - 98);
    }
    const [wide, high] = [Math.max(...seen.map(({ x }) => x)) - Math.min(...seen.map(({ x }) => x)), Math.max(...seen.map(({ y }) => y)) - Math.min(...seen.map(({ y }) => y))];
    expect(Math.max(wide / (right - left), high / (height - 190))).toBeGreaterThan(0.98);
    expect(outside).toMatchObject({ ...FIRST, fitted: true });
  });

  test("has the bottom of the plan nearest, and its right on the right", () => {
    const camera = cameraOutside(first, size);
    const at = (x: number, y: number) => toScreen(camera, [x, 0, y]);
    expect(at(5_000, 8_000).far).toBeLessThan(at(5_000, 0).far);
    expect(at(10_000, 4_000).x).toBeGreaterThan(at(0, 4_000).x);
  });

  test("doesn't make a tiny home enormous", () => expect(fitOutside({ from: [0, 0, 0], to: [500, 500, 500] }, size).scale).toBeLessThanOrEqual(0.2));
});

describe("limits", () => {
  const far = { ...first, tilt: 200, scale: 9, about: [-99_999, 99_999, 99_999] as const };

  test("hold for tilt, scale and the middle", () => {
    expect(within(far, home)).toMatchObject({ tilt: 89.5, scale: 0.3, about: [-1_300, 2_500, 9_300] });
    expect(within({ ...far, tilt: -5, scale: 0 }, home)).toMatchObject({ tilt: 6, scale: 0.005 });
  });

  test("hold after every gesture", async () => {
    const amount = fc.integer({ min: -5_000, max: 5_000 });
    await fc.assert(
      fc.property(anyOutside, amount, amount, fc.double({ min: 0, max: 5, noNaN: true }), anyPixel, (outside, x, y, scale, at) => {
        for (const after of [turnedBy(outside, { x, y }, "home-follows", home), movedBy(outside, { x, y }, home), zoomedTo(outside, scale, size, home, at)]) {
          expect(after).toEqual({ ...within(after, home), fitted: false });
        }
      }),
    );
  });
});

describe("gestures", () => {
  test("turn the home with the pointer, or against it", () => {
    const near: Place = [first.about[0], 0, 8_300];
    const x = (outside: Outside) => toScreen(cameraOutside({ ...outside, tilt: 20 }, size), near).x;
    const start = { ...first, turn: 0 };
    expect(x(turnedBy(start, { x: 50, y: 0 }, "home-follows", home))).toBeGreaterThan(x(start));
    expect(x(turnedBy(start, { x: 50, y: 0 }, "viewpoint-follows", home))).toBeLessThan(x(start));
    expect(turnedBy(start, { x: 0, y: 50 }, "home-follows", home).tilt).toBeCloseTo(63, 6);
    expect(turnedBy(start, { x: 0, y: 50 }, "viewpoint-follows", home).tilt).toBeCloseTo(33, 6);
  });

  test("move the home with the pointer", () => {
    const before = toScreen(cameraOutside(first, size), first.about);
    const after = toScreen(cameraOutside(movedBy(first, { x: 40, y: 10 }, home), size), first.about);
    expect(after.x - before.x).toBeCloseTo(40, 0);
    expect(Math.abs(after.y - before.y - 10)).toBeLessThan(1);
  });

  test("zoom around the floor under the pointer", () => {
    const at = { x: 700, y: 500 };
    const under = atHeight(cameraOutside(first, size), at, 0);
    const closer = zoomedTo(first, first.scale * 1.5, size, home, at);
    const now = atHeight(cameraOutside(closer, size), at, 0);
    expect(closer.scale).toBeCloseTo(first.scale * 1.5, 9);
    expect([now?.x, now?.y]).toEqual([expect.closeTo(under?.x ?? NaN, 3), expect.closeTo(under?.y ?? NaN, 3)]);
  });

  test("end that it follows the size of the workspace", () => {
    const other = { width: 1_000, height: 700 };
    expect(followed(first, home, other)).toEqual(fitOutside(home, other));
    const moved = movedBy(first, { x: 10, y: 0 }, home);
    expect(followed(moved, home, other)).toEqual(moved);
  });
});

test("the nearest distance that is drawn grows with that of the viewpoint", () => {
  const nearest = (scale: number) => {
    const { projection } = matricesOf(cameraOutside({ ...first, scale }, size), home, -80);
    return (projection[14] ?? 0) / ((projection[10] ?? 0) - 1);
  };
  const all = [0.3, 0.1, 0.05, 0.02, 0.005].map(nearest);
  expect(all).toEqual(all.toSorted((a, b) => a - b));
  expect(all[0]).toBeGreaterThanOrEqual(119.9);
  expect(all.at(-1)).toBeGreaterThan(200_000);
});

describe("the way from the plan to 3D", () => {
  const view = { scale: 0.08, x: 300, y: 100 };
  const over = poseOverPlan(view, size);
  const goal = poseOutside(first, size);

  test("starts where the plan is, as large", () => {
    const camera = cameraFrom(over, size);
    for (const [x, , y] of corners) {
      const seen = toScreen(camera, [x, 0, y]);
      expect(Math.hypot(seen.x - (x * view.scale + view.x), seen.y - (y * view.scale + view.y))).toBeLessThan(3);
    }
  });

  test("ends at the viewpoint, and never jumps", () => {
    expect(between(over, goal, 0)).toEqual(over);
    const last = between(over, goal, 1);
    expect(last.turn).toBeCloseTo(goal.turn);
    for (const i of [0, 1, 2] as const) expect(last.eye[i]).toBeCloseTo(goal.eye[i], 6);
    let before = cameraFrom(over, size);
    for (let i = 1; i <= 60; i++) {
      const now = cameraFrom(between(over, goal, i / 60), size);
      const [a, b] = [toScreen(before, [5_000, 0, 4_000]), toScreen(now, [5_000, 0, 4_000])];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(60);
      before = now;
    }
  });

  test("turns the shorter way", () => {
    for (const [from, to, half] of [[350, 10, 360], [10, 350, 0], [0, 720, 0], [-170, 170, -180]] as const) {
      expect(between({ ...over, turn: from }, { ...goal, turn: to }, 0.5).turn).toBeCloseTo(half);
    }
  });
});

describe("from inside", () => {
  const inside = { at: { x: 3_000, y: 4_000 }, turn: 0, tilt: 0 };
  const see = (now: typeof inside, place: Place) => toScreen(cameraFrom(poseInside(now, 1_600, size), size), place);

  test("the eyes are where the user stands, and look straight ahead at what is as high", () => {
    const camera = cameraFrom(poseInside(inside, 1_600, size), size);
    expect(camera.eye).toEqual([3_000, 1_600, 4_000]);
    const { x, y } = see(inside, [3_000, 1_600, 0]);
    expect(x).toBeCloseTo(size.width / 2, 6);
    expect(y).toBeCloseTo(size.height / 2, 6);
  });

  test("what is seen follows the pointer, or goes the other way", () => {
    const place: Place = [3_000, 1_600, 0];
    for (const [turning, way] of [["home-follows", 1], ["viewpoint-follows", -1]] as const) {
      const [aside, down] = [see(lookedAround(inside, { x: 50, y: 0 }, turning), place), see(lookedAround(inside, { x: 0, y: 50 }, turning), place)];
      expect(Math.sign(aside.x - size.width / 2)).toBe(way);
      expect(Math.sign(down.y - size.height / 2)).toBe(way);
    }
  });

  test("looks up and down as far as a person can", () => {
    expect(lookedAround(inside, { x: 0, y: 9_000 }, "home-follows").tilt).toBe(-75);
    expect(lookedAround(inside, { x: 0, y: -9_000 }, "home-follows").tilt).toBe(80);
  });
});
