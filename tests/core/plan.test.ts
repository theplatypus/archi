import { describe, expect, test } from "vitest";
import { computed } from "../../src/core/plan/computed";
import { type Plan, startingPlan } from "../../src/core/plan/model";
import type { Face } from "../../src/core/plan/rooms";
import { lockBroken, problemIn, turnedOver } from "../../src/core/plan/rules";
import { contains } from "../../src/core/plan/vector";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withCorner, withLock, withWall, without } from "./build";

const lengths = (faces: readonly Face[] = []) => faces.map((face) => Math.round(face.length)).sort((a, b) => a - b);
const inside = (plan: Plan) => computed(plan).rooms.map((room) => lengths(room.faces));
const outside = (plan: Plan) => computed(plan).outside.map(lengths);
const areas = (plan: Plan) => computed(plan).rooms.map((room) => Math.round(room.area / 1e4) / 100);

describe("starting shapes", () => {
  test("the rectangle has the sizes and area of the specification, and nothing locked", () => {
    expect(inside(rectangle)).toEqual([[8_000, 8_000, 10_000, 10_000]]);
    expect(outside(rectangle)).toEqual([[8_600, 8_600, 10_600, 10_600]]);
    expect(areas(rectangle)).toEqual([80]);
    expect([...rectangle.walls.values()].every((wall) => !wall.locked && wall.thickness === 300)).toBe(true);
  });

  test("the L-shape is possible, and its label is inside", () => {
    const plan = startingPlan("l-shape");
    expect(problemIn(plan)).toBeUndefined();
    expect(areas(plan)).toEqual([65]);
    const [room] = computed(plan).rooms;
    expect(room && contains(room.outline, room.labelAt)).toBe(true);
  });

  test("a blank plan has no room and no problem", () => {
    const plan = startingPlan("blank");
    expect(computed(plan)).toMatchObject({ rooms: [], outside: [], totalArea: 0 });
    expect(problemIn(plan)).toBeUndefined();
  });
});

describe("rooms and sizes", () => {
  test("a partition makes two rooms and leaves the outside sizes whole", () => {
    expect(problemIn(partitioned())).toBeUndefined();
    expect(areas(partitioned()).sort((a, b) => a - b)).toEqual([31.72, 47.72]);
    expect(inside(partitioned())).toContainEqual([3_965, 3_965, 8_000, 8_000]);
    expect(outside(partitioned())).toEqual([[8_600, 8_600, 10_600, 10_600]]);
  });

  test("moving a corner keeps the inside sizes of the walls that don't touch it", () => {
    const plan = withCorner(rectangle, "c1", 2_220, 0);
    expect(problemIn(plan)).toBeUndefined();
    expect(inside(plan)).toEqual([[7_780, 8_000, 8_302, 10_000]]);
  });

  test("an open outline has no room, and its walls have sizes", () => {
    const plan = without(rectangle, TOP);
    expect(computed(plan).rooms).toEqual([]);
    expect(problemIn(plan)).toBeUndefined();
    expect(outside(plan)[0]).toContain(10_000);
  });

  test("a wall standing free inside a room is taken off its area", () => {
    const plan = withWall(rectangle, "free", [4_000, 4_000], [6_000, 4_000]);
    expect(problemIn(plan)).toBeUndefined();
    expect(areas(plan)).toEqual([79.4]);
  });

  test("a wall attached at one end only doesn't cut the room", () => {
    const plan = withWall(rectangle, "stub", [4_000, 0, TOP], [4_000, 3_000], { thickness: 100 });
    expect(problemIn(plan)).toBeUndefined();
    expect(areas(plan)).toEqual([79.7]);
  });

  test("a slanted partition stops at the face of its host, without a gap or an overlap", () => {
    const plan = withWall(rectangle, "s", [3_000, 0, TOP], [6_000, 8_000, BOTTOM], { thickness: 70 });
    const outline = computed(plan).walls.get("s");
    expect(problemIn(plan)).toBeUndefined();
    expect(outline?.points.map((p) => Math.round(p.y)).sort((a, b) => a - b)).toEqual([0, 0, 8_000, 8_000]);
  });
});

describe("rules", () => {
  const free = (x: number) => withWall(rectangle, "free", [x, 1_000], [x, 7_000]);

  test.each([
    ["too short", withWall(rectangle, "x", [4_000, 4_000], [4_070, 4_000]), "too-short"],
    ["past the end", withWall(rectangle, "x", [10_050, 0, TOP], [9_000, 4_000], { thickness: 70 }), "past-the-end"],
    ["off its wall", withWall(rectangle, "x", [4_000, 5, TOP], [4_000, 4_000]), "past-the-end"],
    ["crossing", withWall(rectangle, "x", [4_000, 4_000], [12_000, 4_000]), "crossing"],
    ["overlapping by thickness", free(140), "overlap"],
    ["narrow angle", withWall(rectangle, "x", "c1", [8_000, 300], { thickness: 70 }), "overlap"],
    ["narrow angle along the host", withWall(rectangle, "x", [1_000, 0, TOP], [9_000, 400], { thickness: 70 }), "overlap"],
    ["no space left", withWall(rectangle, "x", [100, 0, TOP], [100, 8_000, BOTTOM], { thickness: 199 }), "no-space"],
  ])("%s", (_name, plan, reason) => {
    expect(problemIn(plan)?.reason).toBe(reason);
  });

  test("a wall may stand next to another", () => {
    expect(problemIn(free(160))).toBeUndefined();
  });

  test("two partitions may meet on both sides of the same wall", () => {
    const middle = withWall(rectangle, "m", [5_000, 0, TOP], [5_000, 8_000, BOTTOM], { thickness: 70 });
    const both = withWall(
      withWall(middle, "l", [0, 4_000, LEFT], [5_000, 4_000, "m"], { thickness: 70 }),
      "r", [5_000, 4_000, "m"], [10_000, 4_500, RIGHT], { thickness: 70 },
    );
    expect(problemIn(both)).toBeUndefined();
    expect(computed(both).rooms).toHaveLength(4);
  });

  test("a room can't be turned inside out", () => {
    const over = withCorner(withCorner(rectangle, "c1", 12_000, 0), "c4", 12_000, 8_000);
    expect(turnedOver(rectangle, over)?.reason).toBe("no-space");
    expect(turnedOver(rectangle, withCorner(rectangle, "c1", 500, 500))).toBeUndefined();
  });

  test("a lock holds both ends and the thickness of its wall, and nothing else", () => {
    const locked = withLock(rectangle, RIGHT);
    expect(lockBroken(locked, withCorner(locked, "c2", 10_000, -500))).toEqual({ reason: "locked", wall: RIGHT });
    expect(lockBroken(locked, without(locked, RIGHT))).toEqual({ reason: "locked", wall: RIGHT });
    expect(lockBroken(locked, withCorner(locked, "c1", 500, 500))).toBeUndefined();
  });
});
