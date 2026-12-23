// What openings do when walls change. See "Following walls" in data-model.md of doors-and-windows.
import { describe, expect, test } from "vitest";
import { type InputOf, type CommandName, call, runCommand } from "../../src/core/commands/registry";
import { type Plan, cornerOf, directionOf, wallOf } from "../../src/core/plan/model";
import { add, scale } from "../../src/core/plan/vector";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withCorner, withOpening } from "./build";

function after<Name extends CommandName>(plan: Plan, name: Name, input: InputOf<Name>): Plan {
  const ran = runCommand(plan, call(name, input));
  if ("refusal" in ran) throw new Error(ran.refusal.message);
  return ran.plan;
}
const refusal = <Name extends CommandName>(plan: Plan, name: Name, input: InputOf<Name>) => {
  const ran = runCommand(plan, call(name, input));
  return "refusal" in ran ? ran.refusal : undefined;
};
const at = (plan: Plan, id = "o") => plan.openings.get(id)?.at;
/** Where the middle of an opening is in the home. */
function place(plan: Plan, id = "o") {
  const opening = plan.openings.get(id);
  if (!opening) throw new Error(id);
  const wall = wallOf(plan, opening.wall);
  return add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), opening.at));
}

/** A window in the top wall, on the right of the middle. */
const plan = withOpening(rectangle, "o", TOP, 7_000);
const divided = withOpening(partitioned(), "o", TOP, 7_000);

describe("an opening keeps its place", () => {
  test("when the start of its wall moves away", () => {
    const next = after(plan, "move-wall", { wall: LEFT, distance: -1_000 });
    expect(at(next)).toBe(8_000);
    expect(place(next).x).toBeCloseTo(7_000, 6);
  });

  test("when the end of its wall moves away", () => {
    expect(at(after(plan, "move-wall", { wall: RIGHT, distance: -1_000 }))).toBe(7_000);
  });

  test("along its wall, when the wall moves sideways", () => {
    const next = after(plan, "move-wall", { wall: TOP, distance: 1_000 });
    expect(place(next).x).toBeCloseTo(7_000, 6);
    expect(place(next).y).toBeCloseTo(1_000, 6);
  });

  test("to the end that didn't move, when its wall turns", () => {
    expect(at(after(plan, "move-corner", { corner: "c2", x: 10_000, y: -2_000 }))).toBe(7_000);
    expect(at(after(plan, "move-corner", { corner: "c1", x: 0, y: -2_000 }))).toBeCloseTo(Math.hypot(10_000, 2_000) - 3_000, 5);
  });

  test("and stays untouched when another wall changes", () => {
    for (const next of [
      after(plan, "move-wall", { wall: BOTTOM, distance: 500 }),
      after(plan, "set-thickness", { wall: TOP, thickness: 100 }),
      after(plan, "set-locked", { walls: [TOP], locked: true }),
      after(plan, "name-room", { x: 5_000, y: 4_000, name: "Kitchen" }),
    ]) {
      expect(next.openings.get("o")).toBe(plan.openings.get("o"));
    }
  });

  test("without rounding, after going back and forth many times", () => {
    let next = plan;
    for (let i = 1; i <= 50; i++) {
      next = after(next, "move-wall", { wall: LEFT, distance: -1_000 / 3 - i / 7 });
      next = after(next, "move-wall", { wall: LEFT, distance: 1_000 / 3 + i / 7 });
    }
    expect(at(next)).toBe(7_000);
  });
});

test("a change to an opening never moves a wall, not even by a hair", () => {
  // Attached corners may be off their wall by a few hundredths of a millimetre.
  const loose = withCorner(divided, "p-b", 4_000, 8_000.01);
  const next = after(loose, "move-opening", { opening: "o", at: 6_000 });
  expect(next.corners).toBe(loose.corners);
  expect(next.walls).toBe(loose.walls);
});

describe("an opening is pushed", () => {
  test("by a corner, by as little as needed", () => {
    expect(at(after(plan, "move-wall", { wall: RIGHT, distance: 2_400 }))).toBe(7_000);
    expect(at(after(plan, "move-wall", { wall: RIGHT, distance: 3_000 }))).toBe(6_400);
  });

  test("and pushes the next one, when they touch", () => {
    const two = withOpening(plan, "n", TOP, 5_500);
    const near = after(two, "move-wall", { wall: RIGHT, distance: 2_600 });
    expect([at(near, "n"), at(near)]).toEqual([5_500, 6_800]);
    const far = after(two, "move-wall", { wall: RIGHT, distance: 3_000 });
    expect([at(far, "n"), at(far)]).toEqual([5_200, 6_400]);
  });

  test.each([
    ["on one side, while its middle is there", 2_400, 7_035],
    ["to the other side, once the partition is past its middle", 3_200, 6_565],
    ["nowhere, once the partition is past it", 5_000, 7_000],
  ])("by a partition, %s", (_name, by, expected) => {
    expect(at(after(divided, "move-wall", { wall: "p", distance: -by }))).toBe(expected);
  });

  test("by a partition that gets thicker", () => {
    expect(at(after(withOpening(partitioned(6_000), "o", TOP, 7_000), "set-thickness", { wall: "p", thickness: 1_000 }))).toBe(7_100);
  });

  test("by a new partition that ends on it", () => {
    const next = after(plan, "add-wall", { from: { wall: TOP, distance: 7_200 }, to: { wall: BOTTOM, distance: 2_800 }, kind: "partition" });
    expect(at(next)).toBe(6_565);
  });

  test("by a slanted wall outside, to the nearest side of where it leaves the wall", () => {
    // It is attached at 4,000 and crosses the outer face around 4,300. The middle of the window is on its left.
    const next = after(withOpening(rectangle, "o", TOP, 4_200, "plain"), "add-wall", { from: { wall: TOP, distance: 4_000 }, to: { x: 7_000, y: -3_000 }, kind: "partition" });
    expect(at(next)).toBeCloseTo(4_300 - 35 * Math.SQRT2 - 450, 5);
  });

  test("by a typed size", () => {
    const next = after(plan, "set-size", { wall: TOP, side: "right", from: "c1", to: "c2", length: 7_000, moves: "to", keepAngles: true });
    expect(at(next)).toBe(6_400);
  });

  test("in a locked wall too, because the lock holds the wall only", () => {
    const locked = after(divided, "set-locked", { walls: [TOP], locked: true });
    expect(at(after(locked, "move-wall", { wall: "p", distance: -2_400 }))).toBe(7_035);
  });
});

describe("without space", () => {
  test("the change is refused, and names the opening", () => {
    expect(refusal(divided, "move-wall", { wall: RIGHT, distance: 5_000 })).toEqual({
      code: "impossible",
      message: "No space for the window.",
      reason: "no-space-window",
      wall: TOP,
      opening: "o",
    });
    expect(refusal(withOpening(partitioned(1_000), "o", TOP, 480, "door"), "set-thickness", { wall: "p", thickness: 500 })).toMatchObject({ reason: "no-space-door" });
  });

  test("a connecting wall that holds an opening doesn't disappear", () => {
    const split = after(rectangle, "split-wall", { wall: TOP, distance: 5_000 });
    const stepped = after(split, "move-wall", { wall: TOP, distance: 2_000 });
    const link = [...stepped.walls.keys()].find((id) => !split.walls.has(id)) ?? "none";
    const door = withOpening(stepped, "o", link, 1_000, "door");
    expect(after(stepped, "move-wall", { wall: TOP, distance: -2_000 }).walls.has(link)).toBe(false);
    expect(refusal(door, "move-wall", { wall: TOP, distance: -2_000 })).toMatchObject({ code: "impossible" });
    expect(refusal(door, "move-wall", { wall: TOP, distance: -1_500 })).toMatchObject({ reason: "no-space-door", opening: "o" });
    expect(after(door, "move-wall", { wall: TOP, distance: -500 }).openings.has("o")).toBe(true);
  });
});
