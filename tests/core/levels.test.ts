// What divides a room, and what follows from it. See "Computed, never stored" in data-model.md of levels.
import { describe, expect, test } from "vitest";
import { type Plan, besideLine, ceilingAbove, computed, levelAt, levelsIn, linesOf } from "../../src/core";
import { spacesIn } from "../../src/core/plan/levels";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, runOn, withLevels, withOpening, withPiece, withStep, withWall } from "./build";

const areas = (plan: Plan) => spacesIn(plan).map(({ area }) => area / 1e6).sort((a, b) => a - b);
const expectAreas = (plan: Plan, ...expected: number[]) => {
  const found = areas(plan);
  expect(found).toHaveLength(expected.length);
  for (const [i, area] of expected.entries()) expect(found[i]).toBeCloseTo(area, 3);
  const inRooms = computed(plan).rooms.reduce((sum, { area }) => sum + area / 1e6, 0);
  expect(found.reduce((sum, area) => sum + area, 0)).toBeCloseTo(inRooms, 3);
  // The point of each is in that one alone.
  for (const level of levelsIn(plan)) expect(levelAt(plan, level.inside)).toBe(level);
};

const ACROSS = [[3_000, 0], [3_000, 8_000]] as const;
const across = withStep(rectangle, "t1", ACROSS, TOP, BOTTOM);
const SQUARE = [[6_000, 2_000], [8_000, 2_000], [8_000, 4_000], [6_000, 4_000]] as const;

describe("what divides a room", () => {
  test("nothing, without a step", () => {
    expectAreas(rectangle, 80);
    expectAreas(partitioned(), 31.72, 47.72);
  });

  test("a step from wall to wall", () => expectAreas(across, 24, 56));
  test("a closed step, whichever way it was drawn", () => {
    expectAreas(withStep(rectangle, "t1", SQUARE), 4, 76);
    expectAreas(withStep(rectangle, "t1", SQUARE.toReversed()), 4, 76);
  });
  test("a closed step inside another one", () => {
    const inner = withStep(withStep(rectangle, "t1", SQUARE), "t2", [[6_500, 2_500], [7_000, 2_500], [7_000, 3_000], [6_500, 3_000]]);
    expectAreas(inner, 0.25, 3.75, 76);
  });
  test("a step on another one, on a wall or around a corner", () => {
    expectAreas(withStep(across, "t2", [[3_000, 4_000], [10_000, 4_000]], "t1", RIGHT), 24, 28, 28);
    expectAreas(withStep(rectangle, "t1", [[0, 2_000], [2_000, 2_000], [2_000, 0]], LEFT, TOP), 4, 76);
    expectAreas(withStep(rectangle, "t1", [[2_000, 0], [2_000, 1_000], [4_000, 1_000], [4_000, 0]], TOP, TOP), 2, 78);
  });
  test("not a step with a free end, until something closes it", () => {
    const open = withStep(rectangle, "t1", [[3_000, 0], [3_000, 5_000]], TOP);
    expectAreas(open, 80);
    expectAreas(withStep(open, "t2", [[0, 4_000], [3_000, 4_000]], LEFT, "t1"), 12, 68);
  });
  test("a wall across a step: four, and two again without it", () => {
    const walled = withWall(withStep(rectangle, "t1", [[0, 3_000], [10_000, 3_000]], LEFT, RIGHT), "p", [4_000, 0, TOP], [4_000, 8_000, BOTTOM], { kind: "partition", thickness: 70 });
    expectAreas(walled, 3.965 * 3, 5.965 * 3, 3.965 * 5, 5.965 * 5);
    const ran = runOn(walled, { name: "delete-walls", input: { walls: ["p"] } });
    if ("refusal" in ran) throw new Error(ran.refusal.message);
    expectAreas(ran.plan, 30, 50);
  });
  test("a step from a wall to one that stands free: nothing, but with a second one it does", () => {
    const standing = withWall(rectangle, "s", [5_000, 3_000], [5_000, 5_000], { thickness: 200 });
    expectAreas(standing, 79.6);
    const one = withStep(standing, "t1", [[0, 4_000], [5_000, 4_000]], LEFT, "s");
    expectAreas(one, 79.6);
    expectAreas(withStep(one, "t2", [[5_000, 4_000], [10_000, 4_000]], "s", RIGHT), 39.8, 39.8);
  });
  test("a platform around a wall that stands free", () => {
    const standing = withWall(rectangle, "s", [5_000, 3_000], [5_000, 5_000], { thickness: 200 });
    expectAreas(withStep(standing, "t1", [[4_000, 2_000], [6_000, 2_000], [6_000, 6_000], [4_000, 6_000]]), 7.6, 72);
  });
});

describe("a wall that touches another one without being attached takes its place from the floor, whichever way it was drawn", () => {
  test.each([
    ["on the right", [9_000, 4_000], [10_000, 4_000], 0, 0.3],
    ["on the left", [0, 4_000], [1_000, 4_000], 0.3, 0],
    ["at the top", [7_000, 0], [7_000, 1_000], 0, 0.3],
    ["at the bottom", [7_000, 7_000], [7_000, 8_000], 0, 0.3],
    ["along a wall", [9_850, 3_000], [9_850, 4_000], 0, 0.3],
    ["outside", [10_300, 4_000], [11_300, 4_000], 0, 0],
  ] as const)("%s", (_, from, to, left, right) => {
    for (const [start, end] of [[from, to], [to, from]] as const) {
      const standing = withWall(rectangle, "s", start, end);
      expect(computed(standing).totalArea / 1e6).toBeCloseTo(80 - left - right, 3);
      expectAreas(withStep(standing, "t1", ACROSS, TOP, BOTTOM), 24 - left, 56 - right);
    }
  });
});

test("walls that touch without being attached can separate two parts of a room: both are levels once there is a step", () => {
  const standing = withWall(rectangle, "s", [7_000, 0], [7_000, 8_000]);
  expect(computed(standing).totalArea / 1e6).toBeCloseTo(77.6, 3);
  expectAreas(withStep(standing, "t1", ACROSS, TOP, BOTTOM), 22.8, 24, 30.8);
});

test("a corner of a room that touches another of its walls, with a step along that wall: no floor is lost", () => {
  const places = [[-1_000, 0], [10_000, 0], [10_000, 4_000], [0, 0], [5_000, 9_000], [-1_000, 9_000]] as const;
  const corners = new Map(places.map(([x, y], i) => [`c${i}`, { id: `c${i}`, x, y }]));
  let plan: Plan = { ...rectangle, corners, walls: new Map() };
  for (const i of places.keys()) plan = withWall(plan, `w${i}`, `c${i}`, `c${(i + 1) % places.length}`, { reference: "right" });
  expectAreas(withStep(plan, "t1", [[-500, 0], [9_000, 0]], "w0", "w0"), 20, 31.5);
});

test("a wall that stands free across the edge of a platform cuts off a corner of it", () => {
  const cut = withWall(withStep(rectangle, "t1", [[7_000, 1_000], [9_000, 1_000], [9_000, 3_000], [7_000, 3_000]]), "s", [6_200, 3_360], [8_000, 960], { thickness: 300 });
  const spaces = spacesIn(cut);
  expect(spaces).toHaveLength(3);
  // What is around both has one hole: the platform and the wall together.
  expect(spaces.map(({ holes }) => holes.length).sort((a, b) => a - b)).toEqual([0, 0, 1]);
  expectAreas(cut, ...areas(cut));
  expect(areas(cut)[2]).toBeGreaterThan(70);
});

test("rooms, their names, areas and sizes are as without steps", () => {
  const named = { ...rectangle, rooms: [{ name: "Living room", x: 5_000, y: 4_000 }] };
  const divided = withLevels(withStep(named, "t1", ACROSS, TOP, BOTTOM), [1_000, 1_000, 300]);
  const plain = ({ rooms, outside, totalArea }: ReturnType<typeof computed>) => ({ rooms: rooms.map(({ name, area, faces, outline }) => ({ name, area, faces, outline })), outside, totalArea });
  expect(plain(computed(divided))).toEqual(plain(computed(named)));
});

describe("heights", () => {
  const plan = withLevels(withStep(across, "t2", [[3_000, 4_000], [10_000, 4_000]], "t1", RIGHT), [1_000, 1_000, -300], [5_000, 1_000, 150, 2_000]);

  test("belong to the level around their point, and are 0 elsewhere", () => {
    const at = (x: number, y: number) => levelAt(plan, { x, y });
    expect([at(2_900, 7_900)?.height, at(9_900, 100)?.height, at(9_900, 7_900)?.height]).toEqual([-300, 150, 0]);
    expect(at(-100, 100)).toBeUndefined();
  });

  test("give what is above a level", () => {
    const above = (x: number, y: number) => ceilingAbove(levelAt(plan, { x, y }) ?? { height: NaN }, 2_500);
    expect([above(1_000, 1_000), above(5_000, 1_000), above(5_000, 5_000)]).toEqual([2_500, 2_150, 2_500]);
  });

  test("tell which side of a line is lower", () => {
    const step = (id: string) => plan.steps.get(id);
    const beside = (id: string) => linesOf(step(id) ?? { points: [], closed: false }).map((line) => besideLine(plan, line));
    // t1 goes down, so its left is the larger x.
    expect(beside("t1").map((found) => [found?.left.height, found?.right.height])).not.toEqual([[0, 0]]);
    expect(beside("t2").map((found) => [found?.left.height, found?.right.height])).toEqual([[150, 0]]);
  });

  test("are the same on both sides along a free end", () => {
    const open = withLevels(withStep(rectangle, "t1", [[3_000, 0], [3_000, 5_000]], TOP), [1_000, 1_000, 200]);
    const [line] = linesOf(open.steps.get("t1") ?? { points: [], closed: false });
    const found = line && besideLine(open, line);
    expect(found?.left).toBe(found?.right);
    expect(found?.left.height).toBe(200);
  });
});

test("a room that stays the same isn't divided again", () => {
  const before = withStep(withStep(partitioned(), "t1", [[0, 4_000], [4_000, 4_000]], LEFT, "p"), "t2", [[4_000, 5_000], [10_000, 5_000]], "p", RIGHT);
  const was = spacesIn(before);
  const after = { ...before, steps: new Map(before.steps).set("t2", { ...(before.steps.get("t2") ?? { id: "t2", closed: false }), points: [{ x: 4_000, y: 6_000 }, { x: 10_000, y: 6_000 }] }) };
  const now = spacesIn(after, before);
  expect(now.filter((space) => was.includes(space))).toHaveLength(2);
  expectAreas(after, 5.965 * 2, 3.965 * 4, 3.965 * 4, 5.965 * 6);
  // And neither with other furniture or openings.
  const furnished = withOpening(withPiece(before, "f1", 2_000, 2_000), "o1", TOP, 7_000);
  expect(spacesIn(furnished, before).every((space) => was.includes(space))).toBe(true);
});

test("random steps and walls: levels fill their rooms, and each holds its own point only", () => {
  let seed = 7;
  const random = (low: number, high: number) => low + ((seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647) * (high - low);
  let levels = 0;
  for (let round = 0; round < 400; round++) {
    let plan: Plan = rectangle;
    for (let i = 0; i < random(0, 3); i++) {
      const ran = runOn(plan, { name: "add-wall", input: { from: { wall: TOP, distance: random(300, 9_700) }, to: { wall: BOTTOM, distance: random(300, 9_700) }, kind: "partition" } });
      if (!("refusal" in ran)) plan = ran.plan;
    }
    // In bands of 2 m, so that steps don't cross each other.
    for (let band = 0; band < 4; band++) {
      const [top, bottom] = [band * 2_000 + random(60, 900), band * 2_000 + random(1_000, 1_940)];
      const [left, right] = [random(-500, 5_000), random(5_200, 10_500)];
      plan = random(0, 1) < 0.5
        ? withStep(plan, `t${band}`, [[left, top], [right, top], [right, bottom], [left, bottom]])
        : withStep(plan, `t${band}`, [[0, top], [random(1_000, 9_000), bottom], [10_000, top]], LEFT, RIGHT);
    }
    const spaces = spacesIn(plan);
    levels += spaces.length;
    const inRooms = computed(plan).rooms.reduce((sum, { area }) => sum + area, 0);
    // Less than a tenth of a square centimetre for each.
    expect(Math.abs(spaces.reduce((sum, { area }) => sum + area, 0) - inRooms)).toBeLessThan(10 * spaces.length + 200);
    for (const level of levelsIn(plan)) expect(levelAt(plan, level.inside)).toBe(level);
  }
  expect(levels).toBeGreaterThan(2_500);
});
