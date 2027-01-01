// Outside walls: which are copied, and where those of two floors line up. See "Computed" in data-model.md of several levels.
import { describe, expect, test } from "vitest";
import { type Plan, type Wall, copyOutside, gapTo, outsideFaces, partsApart } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { problemIn } from "../../src/core/plan/rules";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, turnedRound, withCorner, withLock, withOpening, withPiece, withWall, without } from "./build";

const wallsIn = (plan: Plan) => [...new Set(outsideFaces(plan).map(({ wall }) => wall))].toSorted();
const moved = (plan: Plan, by: { x?: number; y?: number }): Plan => ({
  ...plan,
  corners: new Map([...plan.corners].map(([id, corner]) => [id, { ...corner, x: corner.x + (by.x ?? 0), y: corner.y + (by.y ?? 0) }])),
});
/** Four walls around a closed room. */
function withRoom(plan: Plan, id: string, [left, top, right, bottom]: readonly [number, number, number, number], options: Partial<Wall> = {}): Plan {
  let next = withWall(plan, `${id}1`, [left, top], [right, top], options);
  next = withWall(next, `${id}2`, `${id}1-b`, [right, bottom], options);
  next = withWall(next, `${id}3`, `${id}2-b`, [left, bottom], options);
  return withWall(next, `${id}4`, `${id}3-b`, `${id}1-a`, options);
}
const faceOf = (plan: Plan, wall: string) => {
  const face = outsideFaces(plan).find((one) => one.wall === wall);
  if (!face) throw new Error(wall);
  return face;
};

describe("which walls are outside", () => {
  test("those between a room and the outside, not a partition", () => {
    expect(wallsIn(partitioned())).toEqual([TOP, RIGHT, BOTTOM, LEFT]);
  });

  test("not one that stands free outside, or ends there", () => {
    const plan = withWall(withWall(rectangle, "a", [14_000, 0], [14_000, 5_000]), "b", "c2", [12_000, -3_000]);
    expect(wallsIn(plan)).toEqual([TOP, RIGHT, BOTTOM, LEFT]);
  });

  test("none without a closed room", () => {
    expect(outsideFaces(without(rectangle, TOP))).toEqual([]);
    expect(outsideFaces(startingPlan("blank"))).toEqual([]);
  });

  test("those of two separate houses", () => {
    expect(wallsIn(withRoom(rectangle, "g", [15_000, 0, 20_000, 5_000]))).toEqual(["g1", "g2", "g3", "g4", TOP, RIGHT, BOTTOM, LEFT]);
  });

  test("not those of a closed room that stands inside another one", () => {
    expect(wallsIn(withRoom(rectangle, "g", [3_000, 3_000, 6_000, 6_000]))).toEqual([TOP, RIGHT, BOTTOM, LEFT]);
  });
});

describe("the copy", () => {
  test("has the outside walls in their place, unlocked, and nothing else", () => {
    const full = withPiece(withOpening(withOpening(withLock(withLock(partitioned(), TOP), "p"), "o1", TOP, 2_000), "o2", "p", 4_000, "door"), "f1", 8_000, 4_000);
    const copy = copyOutside({ ...full, rooms: [{ name: "Kitchen", x: 2_000, y: 4_000 }] });
    expect(copy).toEqual(rectangle);
  });

  test("keeps thickness, kind and reference", () => {
    const wall = { ...(rectangle.walls.get(TOP) as Wall), thickness: 420, kind: "partition" as const, reference: "left" as const };
    const copy = copyOutside({ ...rectangle, walls: new Map(rectangle.walls).set(TOP, wall) });
    expect(copy.walls.get(TOP)).toEqual(wall);
  });

  test("an end that was attached along a wall that isn't copied becomes free", () => {
    // A porch that stands on the line of a wall which ends outside: the wall that carries it isn't around a room.
    const carried = withWall(withWall(rectangle, "a", "c2", [16_000, 0]), "b", [13_000, 0, "a"], [13_000, 4_000]);
    const closed = withWall(carried, "d", "b-b", [10_000, 4_000, RIGHT]);
    const copy = copyOutside(closed);
    expect(wallsIn(closed)).toEqual(["a", "b", "d", TOP, RIGHT, BOTTOM, LEFT].toSorted());
    expect(copy.corners.get("b-a")?.attachedTo).toBe("a");
    expect(problemIn(copy)).toBeUndefined();
    for (const corner of copy.corners.values()) expect(corner.attachedTo === undefined || copy.walls.has(corner.attachedTo)).toBe(true);
  });

  test("is the same again when it is copied", () => {
    for (const plan of [rectangle, startingPlan("l-shape"), withRoom(rectangle, "g", [15_000, 0, 20_000, 5_000])]) {
      const copy = copyOutside(plan);
      expect(copyOutside(copy)).toEqual(copy);
      expect(problemIn(copy)).toBeUndefined();
      expect(partsApart(outsideFaces(copy), outsideFaces(plan))).toEqual([]);
    }
  });
});

describe("where they line up", () => {
  const apart = (a: Plan, b: Plan) => partsApart(outsideFaces(a), outsideFaces(b)).map(({ face, from, to }) => [face.wall, Math.round(from), Math.round(to)]);

  test("everywhere on the same walls, however they were drawn", () => {
    expect(apart(rectangle, rectangle)).toEqual([]);
    expect(apart(turnedRound(rectangle), rectangle)).toEqual([]);
  });

  test("within half a millimetre, and no more", () => {
    // Shorter or longer by that much is a part too, so only the walls that moved sideways are looked at.
    const sides = (by: number) => apart(rectangle, moved(rectangle, { x: by })).filter(([wall]) => wall === LEFT || wall === RIGHT);
    expect(sides(0.4)).toEqual([]);
    expect(sides(0.6)).toHaveLength(2);
  });

  test("over a part only, when the other floor is smaller", () => {
    const small = withCorner(withCorner(rectangle, "c2", 6_000, rectangle.corners.get("c2")?.y ?? 0), "c3", 6_000, rectangle.corners.get("c3")?.y ?? 0);
    const found = apart(rectangle, small);
    expect(new Set(found.map(([wall]) => wall))).toEqual(new Set([TOP, RIGHT, BOTTOM]));
    for (const { from, to } of partsApart([faceOf(rectangle, TOP)], outsideFaces(small))) expect(to - from).toBeCloseTo((rectangle.corners.get("c2")?.x ?? 0) - 6_000, 3);
  });

  test("with another thickness, when the outside face is on the same line", () => {
    // Its line is on its inside face, so a thinner one has to move out to have its outside face in the same place.
    const thinner = (by: number): Plan => {
      const plan = withCorner(withCorner(rectangle, "c2", 10_000 + by, 0), "c3", 10_000 + by, 8_000);
      return { ...plan, walls: new Map(plan.walls).set(RIGHT, { ...(plan.walls.get(RIGHT) as Wall), thickness: 200 }) };
    };
    expect(partsApart([faceOf(rectangle, RIGHT)], outsideFaces(thinner(100)))).toEqual([]);
    expect(partsApart([faceOf(rectangle, RIGHT)], outsideFaces(thinner(0)))).toHaveLength(1);
  });

  test("never with a face on the same line that looks the other way", () => {
    // Its left wall has its outside face on the line of the right one of the rectangle, but its room is on the other side.
    const face = faceOf(rectangle, RIGHT).start.x;
    const beside = withRoom(startingPlan("blank"), "g", [face + 150, 0, face + 5_000, 8_000]);
    expect(faceOf(beside, "g4").start.x).toBeCloseTo(face, 3);
    expect(partsApart([faceOf(rectangle, RIGHT)], outsideFaces(beside))).toHaveLength(1);
  });
});

describe("how far apart they are", () => {
  const gap = (a: Plan, b: Plan, wall: string) => gapTo(faceOf(a, wall), outsideFaces(b))?.away;

  test("outwards, or inwards with a minus", () => {
    expect(gap(rectangle, moved(rectangle, { x: 300 }), RIGHT)).toBeCloseTo(300, 6);
    expect(gap(rectangle, moved(rectangle, { x: 300 }), LEFT)).toBeCloseTo(-300, 6);
  });

  test("none when they line up, or when nothing is beside", () => {
    expect(gap(rectangle, rectangle, RIGHT)).toBeUndefined();
    expect(gap(rectangle, moved(rectangle, { y: 20_000 }), RIGHT)).toBeUndefined();
  });

  test("to the nearest one in the same direction", () => {
    const two = withRoom(moved(rectangle, { x: 4_000 }), "g", [-9_000, 1_000, -5_000, 6_000]);
    expect(gap(rectangle, two, RIGHT)).toBeCloseTo(4_000, 6);
  });

  test("for slanted walls too, straight across", () => {
    const turn = (plan: Plan): Plan => ({ ...plan, corners: new Map([...plan.corners].map(([id, c]) => [id, { ...c, x: c.x * 0.8 - c.y * 0.6, y: c.x * 0.6 + c.y * 0.8 }])) });
    const [slanted, away] = [turn(rectangle), turn(moved(rectangle, { x: 250 }))];
    expect(gap(slanted, away, RIGHT)).toBeCloseTo(250, 6);
    expect(partsApart([faceOf(slanted, TOP)], outsideFaces(turn(rectangle)))).toEqual([]);
  });
});
