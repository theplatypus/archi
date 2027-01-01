import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Face, type Plan, angleAt, call, computed } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { LEFT, RIGHT, TOP, partitioned, rectangle, withCorner, withLock, withWall, OneFloor } from "./build";

const faces = (plan: Plan) => {
  const { rooms, outside } = computed(plan);
  return [...rooms.map((room) => room.faces), ...outside].flat();
};
const same = (a: Face) => (b: Face) => a.wall === b.wall && a.side === b.side && a.from === b.from && a.to === b.to;

interface Options {
  readonly moves?: "from" | "to" | "both";
  readonly keepAngles?: boolean;
}

function set(plan: Plan, face: Face | undefined, length: number, { moves = "to", keepAngles = true }: Options = {}) {
  if (!face) throw new Error("No such face.");
  const { wall, side, from, to } = face;
  const answer = new OneFloor(plan).run({
    commands: [call("set-size", { wall, side, from, to, length, moves, keepAngles })],
    origin: { kind: "user" },
  });
  if (answer.status !== "accepted") return { refusal: answer.status === "refused" ? answer.refusal : undefined };
  return { plan: answer.plan, length: faces(answer.plan).find(same(face))?.length };
}

const inside = (plan: Plan, wall: string, from?: string) =>
  computed(plan).rooms.flatMap((room) => room.faces).find((face) => face.wall === wall && (from === undefined || face.from === from));
const outside = (plan: Plan, wall: string) => computed(plan).outside.flat().find((face) => face.wall === wall);
const positions = (plan: Plan | undefined) => ["c1", "c2", "c3", "c4"].map((id) => plan?.corners.get(id)).map((c) => [c?.x, c?.y]);

describe("with angles kept", () => {
  // The inside of the top wall goes from c1, on the left, to c2, on the right.
  test("the right wall moves and the left one stays", () => {
    const { plan, length } = set(rectangle, inside(rectangle, TOP), 8_500);
    expect(length).toBe(8_500);
    expect(positions(plan)).toEqual([[0, 0], [8_500, 0], [8_500, 8_000], [0, 8_000]]);
  });

  test("the other side, or both by half", () => {
    const face = inside(rectangle, TOP);
    expect(positions(set(rectangle, face, 8_500, { moves: "from" }).plan)[0]).toEqual([1_500, 0]);
    expect(positions(set(rectangle, face, 8_500, { moves: "both" }).plan).map(([x]) => x)).toEqual([750, 9_250, 9_250, 750]);
  });

  test("an outside size", () => {
    const { plan, length } = set(rectangle, outside(rectangle, TOP), 9_000);
    expect(length).toBe(9_000);
    expect(inside(plan ?? rectangle, TOP)?.length).toBe(8_400);
  });

  test("a part of a wall moves the partition that ends it", () => {
    const start = partitioned();
    const { plan, length } = set(start, inside(start, TOP, "c1"), 3_000);
    expect(length).toBeCloseTo(3_000, 6);
    expect(plan?.corners.get("p-a")?.x).toBeCloseTo(3_035, 6);
    expect(plan?.corners.get("p-b")?.x).toBeCloseTo(3_035, 6);
    expect(positions(plan)).toEqual(positions(start));
  });

  test("the length of a partition moves the wall it ends on", () => {
    const start = partitioned();
    const { plan, length } = set(start, inside(start, "p"), 7_000);
    expect(length).toBeCloseTo(7_000, 6);
    expect(plan?.walls.size).toBe(5);
    expect(inside(plan ?? start, RIGHT)?.length).toBeCloseTo(7_000, 6);
  });

  test("a free end just moves", () => {
    const start = withWall(rectangle, "stub", [4_000, 0, TOP], [4_000, 3_000], { thickness: 100 });
    const face = faces(start).find(({ wall, to }) => wall === "stub" && to === "stub-b");
    expect(set(start, face, 2_000).plan?.corners.get("stub-b")).toMatchObject({ x: 4_000, y: 2_000 });
  });

  test("angles stay the same on a slanted outline", () => {
    const start = withCorner(rectangle, "c1", 2_220, 700);
    const { plan = start, length } = set(start, outside(start, LEFT), 9_123);
    expect(length).toBeCloseTo(9_123, 2);
    for (const corner of ["c1", "c2", "c3", "c4"]) {
      expect(angleAt(plan, corner)?.sweep).toBeCloseTo(angleAt(start, corner)?.sweep ?? Number.NaN, 9);
    }
  });
});

describe("without keeping the angles", () => {
  test("only the end of the wall moves", () => {
    const { plan, length } = set(rectangle, inside(rectangle, TOP), 8_500, { keepAngles: false });
    expect(length).toBeCloseTo(8_500, 2);
    expect(positions(plan)).toEqual([[0, 0], [expect.closeTo(8_500, 2), 0], [10_000, 8_000], [0, 8_000]]);
  });

  test("an outside size, whose end depends on the new angle", () => {
    const { length } = set(rectangle, outside(rectangle, TOP), 9_000, { keepAngles: false });
    expect(length).toBeCloseTo(9_000, 2);
  });
});

describe("refusals", () => {
  test("a length that isn't possible says why", () => {
    expect(set(rectangle, inside(rectangle, TOP), 50).refusal).toMatchObject({ reason: "too-short" });
    const locked = withLock(rectangle, RIGHT);
    expect(set(locked, inside(locked, TOP), 9_000).refusal).toMatchObject({ reason: "locked", wall: RIGHT });
    expect(set(rectangle, inside(rectangle, TOP), 100_001).refusal?.code).toBe("invalid-input");
  });

  test("a size that doesn't exist is unknown", () => {
    const face = inside(rectangle, TOP);
    expect(set(rectangle, face && { ...face, to: "c3" }, 9_000).refusal).toMatchObject({ code: "unknown-element" });
    expect(set(rectangle, face && { ...face, wall: "nope" }, 9_000).refusal).toMatchObject({ code: "unknown-element" });
  });
});

test("whenever a length is accepted, the size reads it to within 0.01 mm", async () => {
  const start = withWall(partitioned(), "q", [0, 3_000, LEFT], [4_000, 3_400, "p"], { kind: "partition", thickness: 70 });
  const slanted = new OneFloor(start);
  slanted.run({ commands: [call("move-corner", { corner: "c1", x: -900, y: -700 })], origin: { kind: "user" } });
  const plans = [rectangle, start, slanted.plan, withCorner(rectangle, "c3", 7_000, 9_500)];
  expect(slanted.plan).not.toBe(start);
  let accepted = 0;
  let noFit = 0;
  await fc.assert(
    fc.property(
      fc.constantFrom(...plans),
      fc.nat(),
      fc.integer({ min: 500, max: 14_000 }),
      fc.constantFrom("from" as const, "to" as const, "both" as const),
      fc.boolean(),
      (plan, pick, length, moves, keepAngles) => {
        const all = faces(plan);
        const result = set(plan, all[pick % all.length], length, { moves, keepAngles });
        if (result.refusal?.code === "impossible" && result.refusal.reason === "no-fit") noFit += 1;
        if (!result.plan) return;
        accepted += 1;
        expect(Math.abs((result.length ?? Number.NaN) - length)).toBeLessThan(0.01);
      },
    ),
    { numRuns: 1_500 },
  );
  expect(accepted).toBeGreaterThan(600);
  // Nearly every refusal gives a better reason.
  expect(noFit).toBeLessThan(75);
});

test("a size so short that a wall disappears on the way is refused, not an error", () => {
  const open = withWall(withWall(startingPlan("blank"), "q", [0, 0], [4_000, 0]), "r", "q-b", [4_000, 3_000]);
  const triangle = withWall(open, "s", "r-b", "q-a");
  const outcomes = new Set<string>();
  for (const plan of [open, triangle, rectangle, partitioned()]) {
    for (const face of faces(plan)) {
      for (const length of [1, 50, 100, 468]) {
        for (const moves of ["from", "to", "both"] as const) {
          for (const keepAngles of [true, false]) {
            const { refusal } = set(plan, face, length, { moves, keepAngles });
            outcomes.add(refusal?.code ?? "accepted");
          }
        }
      }
    }
  }
  expect([...outcomes].sort((a, b) => a.localeCompare(b))).toEqual(["accepted", "impossible"]);
});
