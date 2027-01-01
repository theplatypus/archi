// Where there is space on a wall, and which openings are possible. See data-model.md of doors-and-windows.
import { describe, expect, test } from "vitest";
import { readProject, writeProject } from "../../src/core/format";
import { type Plan, startingPlan, waysOf } from "../../src/core/plan/model";
import { freeSpaces, insideAt, nearestPlace, spaceOf } from "../../src/core/plan/openings";
import { problemIn } from "../../src/core/plan/rules";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, turnedRound, withCorner, withOpening, withWall } from "./build";

const thin = { kind: "partition", thickness: 70 } as const;
const spaces = (plan: Plan, wall: string) => freeSpaces(plan, wall).map(({ from, to }) => [Number(from.toFixed(2)), Number(to.toFixed(2))]);

describe("free space on a wall", () => {
  test("goes from corner to corner inside the room", () => {
    for (const [wall, length] of [[TOP, 10_000], [RIGHT, 8_000], [BOTTOM, 10_000], [LEFT, 8_000]] as const) {
      expect(spaces(rectangle, wall)).toEqual([[0, length]]);
    }
  });

  test("leaves out the other wall at a corner that points inwards", () => {
    // The third wall of the L-shape ends behind the thickness of the fourth.
    expect(spaces(startingPlan("l-shape"), "w3")).toEqual([[0, 4_700]]);
  });

  test("is cut by a partition, on whichever way the wall runs", () => {
    expect(spaces(partitioned(), TOP)).toEqual([[0, 3_965], [4_035, 10_000]]);
    expect(spaces(partitioned(), BOTTOM)).toEqual([[0, 5_965], [6_035, 10_000]]);
    expect(spaces(partitioned(), "p")).toEqual([[0, 8_000]]);
  });

  test("is cut by walls on both sides, also when they start at the same place", () => {
    expect(spaces(withWall(partitioned(), "q", [4_500, 0, TOP], [4_500, -3_000]), TOP)).toEqual([[0, 3_965], [4_035, 4_350], [4_650, 10_000]]);
    expect(spaces(withWall(partitioned(), "q", [4_000, 0, TOP], [4_000, -3_000]), TOP)).toEqual([[0, 3_850], [4_150, 10_000]]);
  });

  test("leaves out more for a slanted wall", () => {
    const by = 35 * Math.SQRT2;
    expect(spaces(withWall(rectangle, "q", [4_000, 0, TOP], [7_000, 3_000], thin), TOP)).toEqual([
      [0, Number((4_000 - by).toFixed(2))],
      [Number((4_000 + by).toFixed(2)), 10_000],
    ]);
  });

  test("starts at the face of the wall it is attached to, and goes up to a free end", () => {
    expect(spaces(withWall(partitioned(), "q", [4_000, 3_000, "p"], [10_000, 3_000, RIGHT], thin), "q")).toEqual([[35, 6_000]]);
    expect(spaces(withWall(rectangle, "q", [0, 3_000, LEFT], [2_000, 3_000], thin), "q")).toEqual([[0, 2_000]]);
  });

  test("never goes past the corners, even where the shape of the wall does", () => {
    // Two walls that are almost in line, on different sides of their line.
    const one = withWall(startingPlan("blank"), "q", [0, 3_000], [2_000, 3_000]);
    for (const plan of [withWall(one, "r", "q-b", [10_000, 0], { reference: "right" }), withWall(one, "r", [10_000, 0], "q-b", { reference: "left" })]) {
      const length = Math.hypot(8_000, 3_000);
      const [[from = -1, to = -1] = []] = spaces(plan, "r");
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(Number(length.toFixed(2)));
      for (const wanted of [-1_000, length + 1_000]) {
        const at = nearestPlace(plan, "r", 300, wanted)?.at ?? -1;
        const placed = withOpening(plan, "o", "r", at, "door", 300);
        expect(problemIn(placed)).toBeUndefined();
        expect(readProject(writeProject(placed))).toHaveProperty("plan");
      }
      expect(problemIn(withOpening(plan, "o", "r", -200, "door", 300))).toMatchObject({ reason: "no-space-door" });
    }
  });

  test("follows a wall that turned", () => {
    const [[from = 0, to = 0] = []] = spaces(withCorner(rectangle, "c2", 10_000, -2_000), TOP);
    expect(from).toBeGreaterThanOrEqual(0);
    expect(to).toBeLessThanOrEqual(Math.hypot(10_000, 2_000) + 0.01);
    expect(to - from).toBeGreaterThan(9_900);
  });

  test("is shared with the openings that are there already", () => {
    const plan = withOpening(withOpening(rectangle, "a", TOP, 2_000), "b", TOP, 6_000, "door");
    expect(spaces(plan, TOP)).toEqual([[0, 1_400], [2_600, 5_550], [6_450, 10_000]]);
    expect(spaceOf(plan, "a")).toEqual({ from: 0, to: 5_550 });
    expect(spaceOf(plan, "b")).toEqual({ from: 2_600, to: 10_000 });
    expect(spaces(plan, BOTTOM)).toEqual([[0, 10_000]]);
  });
});

describe("the nearest place", () => {
  const plan = withOpening(partitioned(), "a", TOP, 2_000);
  test.each([
    ["where it was asked", 900, 5_000, 5_000],
    ["against a corner", 900, -500, 450],
    ["on the nearest side of a window", 900, 2_100, 3_050],
    ["on the other side of a partition, when there is no space on this one", 1_500, 3_500, 4_785],
  ])("%s", (_name, width, wanted, at) => {
    expect(nearestPlace(plan, TOP, width, wanted)?.at).toBeCloseTo(at, 6);
  });

  test("comes with the free space around it, and may ignore the opening that moves", () => {
    expect(nearestPlace(plan, TOP, 1_200, 2_500, "a")).toEqual({ at: 2_500, space: { from: 0, to: 3_965 } });
  });

  test("doesn't exist when nothing is wide enough", () => {
    expect(nearestPlace(plan, TOP, 6_000, 5_000)).toBeUndefined();
    expect(nearestPlace(plan, "none", 900, 5_000)).toBeUndefined();
  });
});

describe("an impossible opening", () => {
  test.each([
    ["past the start", withOpening(rectangle, "a", TOP, 599), "no-space-window"],
    ["past the end", withOpening(rectangle, "a", TOP, 9_600, "door"), "no-space-door"],
    ["in a partition's place", withOpening(partitioned(), "a", TOP, 4_000, "plain"), "no-space-plain"],
    ["over another one", withOpening(withOpening(rectangle, "b", TOP, 2_000), "a", TOP, 3_000, "door"), "no-space-door"],
    ["wider than its wall", withOpening(rectangle, "a", LEFT, 4_000, "plain", 8_001), "no-space-plain"],
  ])("%s", (_name, plan, reason) => {
    const wall = plan.openings.get("a")?.wall;
    expect(problemIn(plan)).toEqual({ reason, wall, opening: "a" });
  });

  test.each([
    ["against both corners", withOpening(withOpening(rectangle, "a", TOP, 600), "b", TOP, 9_400)],
    ["side by side", withOpening(withOpening(rectangle, "a", TOP, 2_000), "b", TOP, 3_200)],
    ["against a partition", withOpening(partitioned(), "a", TOP, 3_365)],
    ["as wide as its wall", withOpening(rectangle, "a", LEFT, 4_000, "plain", 8_000)],
  ])("but not %s", (_name, plan) => {
    expect(problemIn(plan)).toBeUndefined();
  });
});

describe("the inside of a wall", () => {
  const inside = (plan: Plan, wall: string, at = 2_000) => insideAt(plan, { wall, at });

  test.each([TOP, RIGHT, BOTTOM, LEFT])("is where the room is, whichever way %s was drawn", (wall) => {
    expect(inside(rectangle, wall)).toBe("right");
    expect(inside(turnedRound(rectangle), wall)).toBe("left");
  });

  test("is nowhere between two rooms, or without a room", () => {
    expect(inside(partitioned(), "p")).toBeUndefined();
    expect(inside(partitioned(), TOP)).toBe("right");
    expect(inside(withWall(startingPlan("blank"), "q", [0, 0], [5_000, 0]), "q")).toBeUndefined();
    // Standing free inside a room, then attached to one of its walls.
    expect(inside(withWall(rectangle, "q", [2_000, 3_000], [7_000, 3_000]), "q")).toBeUndefined();
    expect(inside(withWall(rectangle, "q", [0, 3_000, LEFT], [5_000, 3_000]), "q")).toBeUndefined();
  });

  test("depends on the place, when a room is beside one part only", () => {
    const line = withWall(startingPlan("blank"), "q", [0, 0], [10_000, 0]);
    const plan = withWall(withWall(withWall(line, "r", [3_000, 0, "q"], [3_000, 4_000]), "s", "r-b", [7_000, 4_000]), "t", "s-b", [7_000, 0, "q"]);
    expect([1_000, 5_000, 9_000].map((at) => inside(plan, "q", at))).toEqual([undefined, "right", undefined]);
  });

  test("is found on slanted walls", () => {
    const plan = withWall(withWall(withWall(startingPlan("blank"), "q", [0, 0], [6_000, 1_000]), "r", "q-b", [2_000, 7_000]), "s", "r-b", "q-a");
    for (const wall of ["q", "r", "s"]) {
      expect(inside(plan, wall)).toBe("right");
      expect(inside(turnedRound(plan), wall)).toBe("left");
    }
  });
});

test("each type says what can be chosen", () => {
  const ways = (kind: "door" | "window" | "plain", type = "single") => {
    const opening = withOpening(rectangle, "o", TOP, 3_000, kind).openings.get("o");
    const { hinges, opensTo, alsoTilts } = waysOf({ ...opening, type } as Parameters<typeof waysOf>[0]);
    return [hinges, opensTo, alsoTilts];
  };
  expect(ways("window", "single")).toEqual([true, true, true]);
  expect(ways("window", "double")).toEqual([false, true, true]);
  expect(ways("window", "sliding")).toEqual([true, true, false]);
  expect(ways("window", "tilting")).toEqual([false, true, false]);
  expect(ways("window", "fixed")).toEqual([false, false, false]);
  expect(ways("door", "single")).toEqual([true, true, false]);
  expect(ways("door", "double")).toEqual([false, true, false]);
  expect(ways("door", "sliding")).toEqual([true, true, false]);
  expect(ways("plain")).toEqual([false, false, false]);
});
