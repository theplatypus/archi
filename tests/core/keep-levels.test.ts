// A height stays with its level, whatever happens to walls and steps (FR-032). See research.md of levels, section 3.
import { describe, expect, test } from "vitest";
import { type Plan, levelAt, levelsIn, samePlan } from "../../src/core";
import { BOTTOM, LEFT, RIGHT, TOP, OneFloor, partitioned, rectangle, runOn, withLevels, withStep, withWall } from "./build";

function after(plan: Plan, name: string, input: object): Plan {
  const ran = runOn(plan, { name, input });
  if ("refusal" in ran) throw new Error(ran.refusal.message);
  return ran.plan;
}
const heightAt = (plan: Plan, x: number, y: number) => levelAt(plan, { x, y })?.height;
const heights = (plan: Plan) => levelsIn(plan).map(({ height }) => height).sort((a, b) => a - b);

/** 3 m on the left at -30 cm, and 7 m on the right at the main height. */
const sunken = withLevels(withStep(rectangle, "t1", [[3_000, 0], [3_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, -300]);

describe("divided and joined", () => {
  test("both parts of a divided level keep its height and its ceiling", () => {
    const plan = withLevels(rectangle, [5_000, 4_000, 300, 2_100]);
    const parts = levelsIn(after(plan, "add-wall", { from: { wall: TOP, distance: 2_000 }, to: { wall: BOTTOM, distance: 3_000 }, kind: "partition" }));
    expect(parts.map(({ height, ceiling }) => [height, ceiling])).toEqual([[300, 2_100], [300, 2_100]]);
  });

  test("a deleted step leaves the height of the larger side", () => {
    expect(heights(after(sunken, "delete-steps", { steps: ["t1"] }))).toEqual([0]);
    const other = withLevels(sunken, [5_000, 1_000, 200]);
    const joined = after(other, "delete-steps", { steps: ["t1"] });
    expect(heights(joined)).toEqual([200]);
    expect(joined.levels).toHaveLength(1);
  });

  test("a deleted partition too, unless steps still divide the room", () => {
    const rooms = withLevels(partitioned(), [1_000, 1_000, -300], [8_000, 1_000, 300]);
    expect(heights(after(rooms, "delete-walls", { walls: ["p"] }))).toEqual([300]);
    const stepped = withStep(rooms, "t1", [[0, 6_000], [3_000, 6_000], [3_000, 8_000]], LEFT, BOTTOM);
    const plan = withLevels(stepped, [1_000, 1_000, -300], [1_000, 7_000, 100], [8_000, 1_000, 300]);
    const joined = after(plan, "delete-walls", { walls: ["p"] });
    expect([heightAt(joined, 1_000, 7_000), heightAt(joined, 1_000, 1_000), heightAt(joined, 8_000, 1_000)]).toEqual([100, 300, 300]);
  });

  test("a wall across a step gives four, and deleting it two again", () => {
    const level = withLevels(withStep(rectangle, "t1", [[0, 3_000], [10_000, 3_000]], LEFT, RIGHT), [5_000, 1_000, 150]);
    const four = after(level, "add-wall", { from: { wall: TOP, distance: 6_000 }, to: { wall: BOTTOM, distance: 4_000 }, kind: "partition", newWall: "p" });
    expect(heights(four)).toEqual([0, 0, 150, 150]);
    const two = after(four, "delete-walls", { walls: ["p"] });
    expect(heights(two)).toEqual([0, 150]);
    expect(heightAt(two, 9_000, 1_000)).toBe(150);
  });
});

describe("moved", () => {
  test("a partition far into the next room: both rooms keep theirs, and so they do on the way back", () => {
    const rooms = withLevels(partitioned(), [3_900, 4_000, -300], [4_200, 4_000, 300]);
    for (const distance of [-5_000, -2_000, -300, 300, 2_000, 3_500]) {
      const moved = after(rooms, "move-wall", { wall: "p", distance });
      expect([heightAt(moved, 50, 50), heightAt(moved, 9_950, 50)], String(distance)).toEqual([-300, 300]);
      const back = after(moved, "move-wall", { wall: "p", distance: -distance });
      expect([heightAt(back, 50, 50), heightAt(back, 9_950, 50)], String(distance)).toEqual([-300, 300]);
    }
  });

  test("a step across the whole room", () => {
    // Past the point of the level on its left.
    for (const distance of [2_500, -6_500]) {
      const moved = after(sunken, "move-step-line", { step: "t1", line: 1, distance });
      expect([heightAt(moved, 20, 4_000), heightAt(moved, 9_980, 4_000)]).toEqual([-300, 0]);
      expect(moved.levels).toHaveLength(1);
    }
  });

  test("a platform that gets larger and smaller", () => {
    const platform = withLevels(withStep(rectangle, "t1", [[1_000, 1_000], [3_000, 1_000], [3_000, 3_000], [1_000, 3_000]]), [1_100, 1_100, 150]);
    const moved = after(platform, "move-step-line", { step: "t1", line: 4, distance: 1_500 });
    expect(heights(moved)).toEqual([0, 150]);
    expect(heightAt(moved, 2_900, 2_900)).toBe(150);
  });

  test("a step that goes through two rooms: what has its name in the other room isn't taken for it", () => {
    const through = withStep(partitioned(), "t1", [[500, 0], [8_000, 8_000]], TOP, BOTTOM);
    const plan = withLevels(through, [3_500, 1_000, -150], [1_000, 7_000, -300], [9_000, 1_000, 300, 2_000], [5_000, 7_500, 200]);
    // Along the wall at the top, and around the corner to the one on the left, which goes up.
    for (const to of [{ x: 1_000, y: 0 }, { wall: LEFT, distance: 7_000 }]) {
      const moved = after(plan, "move-step-point", { step: "t1", point: 1, to });
      expect([heightAt(moved, 3_500, 1_000), heightAt(moved, 1_000, 7_000), heightAt(moved, 9_000, 1_000), heightAt(moved, 5_000, 7_500)]).toEqual([-150, -300, 300, 200]);
    }
  });

  test("an outside wall with its room, and a wall that gets another thickness", () => {
    expect(heightAt(after(sunken, "move-wall", { wall: LEFT, distance: -2_500 }), -2_000, 4_000)).toBe(-300);
    expect(heightAt(after(sunken, "move-wall", { wall: LEFT, distance: 2_000 }), 2_500, 4_000)).toBe(-300);
    expect(heightAt(after(sunken, "set-thickness", { wall: LEFT, thickness: 500 }), 1_000, 4_000)).toBe(-300);
  });

  describe("between walls at a sharp angle, where the outline of a level crosses itself and a part of it is inside out", () => {
    test("a level between a step and a wall that moves", () => {
      const none = { ...rectangle, corners: new Map(), walls: new Map() };
      const wedge = withWall(withWall(withWall(none, "q", [500, 3_000], [7_587, 0]), "r", "q-b", [4_000, 3_000]), "s", "r-b", "q-a");
      const plan = withLevels(withStep(wedge, "t1", [[6_674.5, 763], [641.7, 2_940]], "r", "q"), [5_963, 942, 150]);
      expect(heights(plan)).toEqual([0, 150]);
      expect(heights(after(plan, "move-wall", { wall: "r", distance: 170 }))).toEqual([0, 150]);
    });

    // At 965 mm, all that is left of the room is a tip of a few centimetres.
    test.each([849, 965])("a room beside a wall that gets %i mm thick, with a ceiling of its own", (thickness) => {
      const corner = withWall(rectangle, "w5", [9_500, 0, TOP], [10_000, 2_960, RIGHT]);
      const plan = withLevels(corner, [9_846, 238, 300, 2_000]);
      const thicker = after(plan, "set-thickness", { wall: "w5", thickness });
      expect(levelsIn(thicker).map(({ height, ceiling }) => [height, ceiling])).toEqual([[0, undefined], [300, 2_000]]);
      // Its point is well inside that tip, not on the face of a wall.
      expect(thicker.levels[0]?.y).toBeGreaterThan(10);
      expect(thicker.levels[0]?.x).toBeLessThan(10_000);
    });
  });

  test("a split wall changes nothing", () => {
    const split = after(sunken, "split-wall", { wall: TOP, distance: 1_500 });
    expect(split.levels).toBe(sunken.levels);
  });
});

describe("open rooms", () => {
  test("heights wait in an open room, and come back when it is closed", () => {
    const plan = withLevels(sunken, [1_000, 1_000, -300], [6_000, 1_000, 200, 2_000]);
    const open = after(plan, "delete-walls", { walls: [RIGHT] });
    expect(levelsIn(open)).toEqual([]);
    expect(open.levels).toEqual(plan.levels);
    const closed = after(open, "add-wall", { from: { corner: "c2" }, to: { corner: "c3" }, kind: "wall" });
    expect(heights(closed)).toEqual([-300, 200]);
    expect(closed.levels).toEqual(plan.levels);
  });

  test("two that wait where there is one level now: one of them stays", () => {
    const plan = withLevels(sunken, [1_000, 1_000, -300], [6_000, 1_000, 200]);
    const open = after(after(plan, "delete-walls", { walls: [RIGHT] }), "delete-steps", { steps: ["t1"] });
    const closed = after(open, "add-wall", { from: { corner: "c2" }, to: { corner: "c3" }, kind: "wall" });
    expect(closed.levels).toHaveLength(1);
  });

  test("a room that takes the place of an open one keeps its own height", () => {
    const two = withWall(rectangle, "a", "c2", [13_000, 0]);
    const beside = withWall(withWall(two, "b", "a-b", [13_000, 8_000]), "c", "b-b", "c3");
    const open = after(withLevels(beside, [11_500, 1_000, 400]), "delete-walls", { walls: ["b"] });
    const wider = after(open, "move-wall", { wall: RIGHT, distance: -2_500 });
    expect(heights(wider)).toEqual([0]);
    expect(wider.levels).toEqual([]);
  });
});

test("the main height under the usual ceiling isn't stored, and undo brings everything back", () => {
  const session = new OneFloor(sunken);
  const run = (name: string, input: object) => session.run({ commands: [{ name, input }], origin: { kind: "user" } });
  expect(run("set-level", { x: 1_000, y: 1_000, height: 0 }).status).toBe("accepted");
  expect(session.plan.levels).toEqual([]);
  run("move-wall", { wall: TOP, distance: 1_000 });
  run("delete-steps", { steps: ["t1"] });
  while (session.undo());
  expect(samePlan(session.plan, sunken)).toBe(true);
});
