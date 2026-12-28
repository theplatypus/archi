// Where a piece of furniture can be. See "Computed, never stored" in data-model.md of furniture.
import { describe, expect, test } from "vitest";
import { computed } from "../../src/core";
import type { Piece, Plan } from "../../src/core/plan/model";
import { angleFacing, boxOf, calledPiece, directionsOf, distanceToWall, isAgainstWall, nearestPlaceFor, normalAngle, pieceProblem, roomAround, wallUnder } from "../../src/core/plan/pieces";
import { problemIn } from "../../src/core/plan/rules";
import { type Point, distance } from "../../src/core/plan/vector";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, pieceOf, rectangle, withPiece, withWall } from "./build";

// The rectangle is 10 x 8 m inside, from 0, 0.
const at = (plan: Plan, x: number, y: number, given: Partial<Piece> = {}) => pieceOf(withPiece(plan, "f", x, y, given), "f");
const under = (plan: Plan, x: number, y: number, given: Partial<Piece> = {}) => wallUnder(plan, at(plan, x, y, given));
const near = (points: readonly Point[], expected: readonly (readonly [number, number])[]) => {
  expect(points).toHaveLength(expected.length);
  for (const [i, [x, y]] of expected.entries()) expect(distance(points[i] ?? { x: NaN, y: NaN }, { x, y })).toBeLessThan(1e-6);
};

describe("the box of a piece", () => {
  test("has its back towards the top at 0, and turns right", () => {
    near(boxOf(at(rectangle, 1_000, 1_000)), [[250, 700], [1_750, 700], [1_750, 1_300], [250, 1_300]]);
    // Its back is on the right, its left side at the top.
    near(boxOf(at(rectangle, 1_000, 1_000, { angle: 90 })), [[1_300, 250], [1_300, 1_750], [700, 1_750], [700, 250]]);
    near(boxOf(at(rectangle, 0, 0, { angle: 45, width: 200, depth: 200 })), [[0, -141.421_356], [141.421_356, 0], [0, 141.421_356], [-141.421_356, 0]]);
  });

  test.each([0, 30, 90, 179.5, 200, 270, 359])("an angle of %d is found again from its front", (angle) => {
    expect(angleFacing(directionsOf({ angle }).front)).toBeCloseTo(angle, 9);
  });

  test("any angle is brought between 0 and 360", () => {
    expect([360, -90, 725, -1e-20, 0].map(normalAngle)).toEqual([0, 270, 5, 0, 0]);
  });

  test("is called by its name, or by its kind", () => {
    expect(calledPiece({ kind: "chest-of-drawers" })).toBe("the chest of drawers");
    expect(calledPiece({ kind: "tv-unit" })).toBe("the TV unit");
    expect(calledPiece({ kind: "table", name: "Desk" })).toBe("Desk");
  });
});

describe("a piece and walls", () => {
  test("may touch a wall and go half a millimetre into it, but no more", () => {
    expect(under(rectangle, 5_000, 300)).toBeUndefined();
    expect(under(rectangle, 5_000, 299.6)).toBeUndefined();
    expect(under(rectangle, 5_000, 299.4)).toBe(TOP);
    expect(under(rectangle, 750, 4_000)).toBeUndefined();
    expect(under(rectangle, 749, 4_000)).toBe(LEFT);
    expect(under(rectangle, 9_251, 4_000)).toBe(RIGHT);
    expect(under(rectangle, 5_000, 7_701)).toBe(BOTTOM);
  });

  test("fits into a corner, and nowhere further", () => {
    expect(under(rectangle, 750, 300)).toBeUndefined();
    expect(under(rectangle, 749, 299)).toBeDefined();
  });

  test("may be outside the home, on either side of a wall", () => {
    expect(under(rectangle, 5_000, -601)).toBeUndefined();
    expect(under(rectangle, 5_000, -599)).toBe(TOP);
  });

  test("with a wall right through it, is refused although all its corners are free", () => {
    expect(under(partitioned(), 4_000, 4_000)).toBe("p");
  });

  test("turned, needs the space of its corners", () => {
    const table = { angle: 45, width: 1_000, depth: 1_000 };
    const half = 500 * Math.SQRT2;
    expect(under(rectangle, 5_000, half, table)).toBeUndefined();
    expect(under(rectangle, 5_000, half - 1, table)).toBe(TOP);
  });

  test("lies flat against a slanted wall", () => {
    // From top left to bottom right, 100 thick.
    const slanted = withWall(rectangle, "s", [2_000, 2_000], [6_000, 6_000], { thickness: 100 });
    const away = (50 + 300) / Math.SQRT2;
    const flat = (by: number) => under(slanted, 4_000 + away + by, 4_000 - away - by, { angle: angleFacing({ x: 1, y: -1 }) });
    expect(flat(0)).toBeUndefined();
    expect(flat(-1)).toBe("s");
    // The bounding boxes of both overlap, but nothing else does.
    expect(under(slanted, 5_500, 2_600)).toBeUndefined();
  });

  test("goes around a free wall in a room", () => {
    const free = withWall(rectangle, "s", [4_000, 4_000], [6_000, 4_000], { thickness: 100 });
    expect(under(free, 5_000, 4_351)).toBeUndefined();
    expect(under(free, 5_000, 4_300)).toBe("s");
    expect(under(free, 6_751, 4_000)).toBeUndefined();
    expect(under(free, 6_700, 4_000)).toBe("s");
  });

  test("can't be on a joint of three walls that none of them covers", () => {
    // Three thick walls that meet at 120°.
    const [a, b] = [1_500 * Math.sin(Math.PI / 3), 750];
    let star = withWall(rectangle, "a", [5_000, 4_000], [5_000, 2_500], { thickness: 600 });
    star = withWall(star, "b", "a-a", [5_000 + a, 4_000 + b], { thickness: 600 });
    star = withWall(star, "c", "a-a", [5_000 - a, 4_000 + b], { thickness: 600 });
    expect(problemIn(star)).toBeUndefined();
    expect(under(star, 5_000, 4_000, { width: 100, depth: 100 })).toBeDefined();
    const joint = [...computed(star).joints.values()].find(({ points }) => points.length > 2);
    expect(joint).toBeDefined();
  });

  test("makes the plan impossible, naming the piece and the wall, after any problem of walls and openings", () => {
    const wrong = withPiece(rectangle, "f1", 5_000, 100);
    expect(problemIn(wrong)).toEqual({ reason: "no-space-piece", piece: "f1", wall: TOP });
    expect(problemIn(withWall(wrong, "x", [1_000, 1_000], [1_010, 1_000]))).toMatchObject({ reason: "too-short", wall: "x" });
    expect(pieceProblem(withPiece(rectangle, "f1", 5_000, 1_000))).toBeUndefined();
  });

  test("two pieces may overlap", () => {
    expect(problemIn(withPiece(withPiece(rectangle, "f1", 5_000, 1_000), "f2", 5_100, 1_000))).toBeUndefined();
  });
});

describe("the nearest place", () => {
  test("is the wanted one when it is free", () => {
    const place = { x: 5_000.5, y: 4_000 };
    expect(nearestPlaceFor(rectangle, at(rectangle, 0, 0), place)).toEqual(place);
  });

  test("is beside the wall, or in the corner", () => {
    expect(nearestPlaceFor(rectangle, at(rectangle, 0, 0), { x: 5_000, y: 100 })).toEqual({ x: 5_000, y: 300 });
    expect(nearestPlaceFor(rectangle, at(rectangle, 0, 0), { x: 100, y: 100 }, { inRoom: true })).toEqual({ x: 750, y: 300 });
  });

  test("can be outside, unless it has to be in a room", () => {
    const piece = at(rectangle, 0, 0);
    expect(nearestPlaceFor(rectangle, piece, { x: 5_000, y: -500 })).toEqual({ x: 5_000, y: -600 });
    expect(nearestPlaceFor(rectangle, piece, { x: 5_000, y: -500 }, { inRoom: true })).toEqual({ x: 5_000, y: 300 });
    expect(nearestPlaceFor(rectangle, piece, { x: 5_000, y: -9_000 }, { inRoom: true })).toEqual({ x: 5_000, y: 300 });
  });

  test("doesn't exist when no room is large enough", () => {
    expect(nearestPlaceFor(rectangle, at(rectangle, 0, 0, { width: 8_100, depth: 8_100 }), { x: 5_000, y: 4_000 }, { inRoom: true })).toBeUndefined();
    // Exactly as large as the room.
    expect(nearestPlaceFor(rectangle, at(rectangle, 0, 0, { width: 10_000, depth: 8_000 }), { x: 4_000, y: 4_100 }, { inRoom: true })).toEqual({ x: 5_000, y: 4_000 });
  });

  const crowded = withWall(withWall(partitioned(), "q", [0, 3_000, LEFT], [2_500, 3_000], { thickness: 100 }), "s", [5_500, 1_500], [8_500, 5_000], { thickness: 200 });
  test.each([0, 25, 90, 137])("at %d°, no point of a fine grid is closer", (angle) => {
    const piece = at(crowded, 0, 0, { angle, width: 1_400, depth: 700 });
    const all = Array.from({ length: 80 }, (_, i) => ({ x: -200 + (i % 10) * 1_130, y: -200 + Math.floor(i / 10) * 1_190 }));
    for (const wanted of [{ x: 3_900, y: 200 }, { x: 1_500, y: 3_100 }, { x: 7_000, y: 3_300 }, { x: 100, y: 7_900 }, { x: 4_100, y: 4_000 }, ...all]) {
      for (const inRoom of [true, false]) {
        const found = nearestPlaceFor(crowded, piece, wanted, { inRoom });
        if (!found) throw new Error("There is a place.");
        expect(wallUnder(crowded, { ...piece, ...found })).toBeUndefined();
        if (inRoom) expect(roomAround(crowded, found)).toBeDefined();
        const away = distance(found, wanted);
        const step = Math.max(10, away / 20);
        for (let x = wanted.x - away; x < wanted.x + away; x += step) {
          for (let y = wanted.y - away; y < wanted.y + away; y += step) {
            if (distance({ x, y }, wanted) > away - 2 || (inRoom && !roomAround(crowded, { x, y }))) continue;
            if (wallUnder(crowded, { ...piece, x, y }) === undefined) throw new Error(`${x}, ${y} is closer to ${wanted.x}, ${wanted.y}`);
          }
        }
      }
    }
  });

  // Close to a wall that isn't the closest one to look at, where a search that ends too early finds a place much further away.
  test.each([
    [6_200, 3_000, 3_000, 900, 1_114],
    [8_000, 3_600, 3_000, 900, 1_076],
    [6_400, 4_600, 3_600, 2_800, 1_100],
  ])("at %d, %d, a wall further away is seen too", (x, y, width, depth, away) => {
    const found = nearestPlaceFor(crowded, at(crowded, x, y, { width, depth }), { x, y }, { inRoom: true });
    expect(Math.floor(distance(found ?? { x: NaN, y: NaN }, { x, y }))).toBe(away);
  });
});

describe("what is around a piece", () => {
  test("the room is the one of its middle", () => {
    const plan = partitioned();
    const [left, right] = [roomAround(plan, { x: 1_000, y: 1_000 }), roomAround(plan, { x: 9_000, y: 1_000 })];
    expect(left).toBeDefined();
    expect(right).toBeDefined();
    expect(left).not.toBe(right);
    expect(roomAround(plan, { x: 12_000, y: 1_000 })).toBeUndefined();
  });

  test("the distance to a wall is straight ahead, to the first one", () => {
    const plan = partitioned();
    expect(distanceToWall(plan, { x: 1_000, y: 1_000 }, { x: 1, y: 0 })).toBeCloseTo(2_965, 6);
    expect(distanceToWall(plan, { x: 1_000, y: 1_000 }, { x: 0, y: -1 })).toBeCloseTo(1_000, 6);
    expect(distanceToWall(plan, { x: 12_000, y: 1_000 }, { x: 1, y: 0 })).toBeUndefined();
    const slanted = Math.SQRT1_2;
    expect(distanceToWall(plan, { x: 1_000, y: 1_000 }, { x: -slanted, y: -slanted })).toBeCloseTo(1_000 * Math.SQRT2, 6);
  });

  test("its back touches a wall up to a millimetre from it", () => {
    expect(isAgainstWall(rectangle, at(rectangle, 5_000, 300))).toBe(true);
    expect(isAgainstWall(rectangle, at(rectangle, 5_000, 299.7))).toBe(true);
    expect(isAgainstWall(rectangle, at(rectangle, 5_000, 300.9))).toBe(true);
    expect(isAgainstWall(rectangle, at(rectangle, 5_000, 302))).toBe(false);
    expect(isAgainstWall(rectangle, at(rectangle, 5_000, 300, { angle: 180 }))).toBe(false);
    expect(isAgainstWall(rectangle, at(rectangle, 9_700, 4_000, { angle: 90 }))).toBe(true);
  });
});
