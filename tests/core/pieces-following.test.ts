// What furniture does when walls change. See "Following walls" in data-model.md of furniture.
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Call, type Plan, Session, call, readProject, roomAround, samePlan, writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { runCommand } from "../../src/core/commands/registry";
import { problemIn } from "../../src/core/plan/rules";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, pieceOf, rectangle, withLock, withOpening, withPiece, withWall } from "./build";

function after(plan: Plan, command: Call): Plan {
  const ran = runCommand(plan, command);
  if ("refusal" in ran) throw new Error(JSON.stringify(ran.refusal));
  return ran.plan;
}
function refusal(plan: Plan, command: Call) {
  const ran = runCommand(plan, command);
  if (!("refusal" in ran)) throw new Error("It was accepted.");
  return ran.refusal;
}
const placeOf = (plan: Plan, id = "f1") => {
  const { x, y } = pieceOf(plan, id);
  return { x, y };
};

// Positive distances go to the right of a wall, which is the inside of the home.
const inwards = (wall: string, distance: number) => call("move-wall", { wall, distance });

describe("a piece that no wall reaches", () => {
  test("is the very same one", () => {
    const plan = withPiece(withPiece(rectangle, "f1", 5_000, 4_000), "f2", 750.123, 4_000, { angle: 0 });
    const next = after(plan, inwards(TOP, 1_000));
    expect(pieceOf(next, "f1")).toBe(pieceOf(plan, "f1"));
    expect(pieceOf(next, "f2")).toBe(pieceOf(plan, "f2"));
  });

  test("stays when its wall moves away, because it isn't attached", () => {
    const plan = withPiece(rectangle, "f1", 5_000, 300);
    expect(placeOf(after(plan, inwards(TOP, -1_000)))).toEqual({ x: 5_000, y: 300 });
  });

  test("stays when only an opening, a name or a lock changes", () => {
    const plan = withPiece(withOpening(rectangle, "o1", TOP, 5_000), "f1", 5_000, 300, { height: 2_000 });
    for (const command of [
      call("move-opening", { opening: "o1", at: 6_000 }),
      call("set-opening", { opening: "o1", aboveFloor: 100 }),
      call("place-opening", { wall: LEFT, at: 4_000, kind: "door" }),
      call("name-room", { x: 5_000, y: 4_000, name: "Bedroom" }),
      call("set-locked", { walls: [TOP], locked: true }),
      call("split-wall", { wall: BOTTOM, distance: 3_000 }),
    ]) {
      expect(pieceOf(after(plan, command), "f1")).toBe(pieceOf(plan, "f1"));
    }
  });
});

describe("a piece that a wall reaches", () => {
  test("moves by what is needed, and keeps its angle and sizes", () => {
    const plan = withPiece(rectangle, "f1", 5_000, 500, { name: "Old one" });
    const next = after(plan, inwards(TOP, 1_000));
    expect(pieceOf(next, "f1")).toEqual({ ...pieceOf(plan, "f1"), y: 1_300 });
    const turned = withPiece(rectangle, "f1", 5_000, 1_000, { angle: 90 });
    expect(pieceOf(after(turned, inwards(TOP, 1_000)), "f1")).toEqual({ ...pieceOf(turned, "f1"), y: 1_750 });
  });

  test("moves aside for a wall that gets thicker", () => {
    const plan = withPiece(partitioned(), "f1", 4_035 + 300, 4_000, { angle: 270 });
    expect(placeOf(after(plan, call("set-thickness", { wall: "p", thickness: 270 })))).toEqual({ x: 4_435, y: 4_000 });
  });

  test("moves aside for a corner that moves", () => {
    const plan = withPiece(rectangle, "f1", 9_000, 300);
    const next = after(plan, call("move-corner", { corner: "c2", x: 10_000, y: 2_000 }));
    expect(placeOf(next)).not.toEqual(placeOf(plan));
    expect(roomAround(next, pieceOf(next, "f1"))).toBeDefined();
  });

  test("moves aside for a new partition, to the nearer side", () => {
    const plan = withPiece(rectangle, "f1", 5_200, 4_000);
    const next = after(plan, call("add-wall", { from: { wall: TOP, distance: 5_000 }, to: { wall: BOTTOM, distance: 5_000 }, kind: "partition" }));
    expect(placeOf(next)).toEqual({ x: 5_785, y: 4_000 });
  });

  test("goes into the home when an outside wall jumps past it", () => {
    const plan = withPiece(rectangle, "f1", 5_000, 1_000);
    // Nothing overlaps then, but the piece would be left outside.
    const next = after(plan, inwards(TOP, 3_000));
    expect(placeOf(next)).toEqual({ x: 5_000, y: 3_300 });
  });

  test("outside the home, only moves out of the way", () => {
    const plan = withPiece(rectangle, "f1", 5_000, -1_000);
    expect(placeOf(after(plan, inwards(TOP, -500)))).toEqual({ x: 5_000, y: -1_100 });
    // The wall jumped past it. It wasn't in a room, so it may stay in one.
    expect(placeOf(after(plan, inwards(TOP, -4_000)))).toEqual({ x: 5_000, y: -1_000 });
  });

  test("stays when a partition goes past, and is in the other room", () => {
    const plan = withPiece(partitioned(), "f1", 6_000, 4_000);
    const side = pieceOf(plan, "f1").x > 4_000;
    const next = after(plan, call("move-wall", { wall: "p", distance: -4_000 }));
    expect(side).toBe(true);
    expect(pieceOf(next, "f1")).toBe(pieceOf(plan, "f1"));
    expect(roomAround(next, { x: 6_000, y: 4_000 })?.outline).not.toEqual(roomAround(plan, { x: 6_000, y: 4_000 })?.outline);
  });

  test("goes back to exactly where it was with one undo", () => {
    const start = withPiece(rectangle, "f1", 5_000, 300);
    const session = new Session(start);
    session.run({ commands: [inwards(TOP, 1_000)], origin: { kind: "user" } });
    expect(session.plan).not.toBe(start);
    session.undo();
    expect(session.plan).toBe(start);
  });

  test("isn't left with a rounding after a wall goes back and forth", () => {
    let plan = withPiece(rectangle, "f1", 5_000, 300);
    for (let i = 0; i < 50; i++) {
      plan = after(plan, inwards(TOP, 100 / 3));
      plan = after(plan, inwards(TOP, -100 / 3));
    }
    const { x, y } = placeOf(plan);
    expect(x).toBe(5_000);
    expect(Math.abs(y - (300 + 100 / 3))).toBeLessThan(0.01);
  });
});

describe("deleting walls", () => {
  test("leaves a piece where it is, even when its room is open", () => {
    const plan = withPiece(rectangle, "f1", 5_000, 300);
    const next = after(plan, call("delete-walls", { walls: [TOP] }));
    expect(pieceOf(next, "f1")).toBe(pieceOf(plan, "f1"));
    expect(roomAround(next, { x: 5_000, y: 300 })).toBeUndefined();
  });
});

describe("no space left", () => {
  const plan = withPiece(rectangle, "f1", 5_000, 4_000, { kind: "double-bed", width: 9_000, depth: 7_000 });

  test("the change is refused, naming the piece and no wall", () => {
    expect(refusal(plan, inwards(TOP, 1_500))).toEqual({ code: "impossible", message: "No space for the double bed.", reason: "no-space-piece", piece: "f1" });
    expect(refusal(withPiece(rectangle, "f1", 5_000, 4_000, { width: 9_000, depth: 7_000, name: "Grandmother's bed" }), inwards(TOP, 1_500))).toMatchObject({ message: "No space for Grandmother's bed." });
  });

  test("walls and openings give their reason first", () => {
    const plan = withOpening(withPiece(rectangle, "f1", 5_000, 4_000, { width: 9_000, depth: 7_000 }), "o1", RIGHT, 4_000, "window", 7_000);
    expect(refusal(plan, inwards(TOP, 1_500))).toMatchObject({ reason: "no-space-window", opening: "o1" });
    expect(refusal(withLock(plan, TOP), inwards(TOP, 1_500))).toMatchObject({ reason: "locked", wall: TOP });
  });

  test("a piece goes to the next room when its own is too small", () => {
    const plan = withPiece(partitioned(), "f1", 2_000, 4_000, { width: 3_800, depth: 7_000 });
    const next = after(plan, call("move-wall", { wall: "p", distance: 2_000 }));
    expect(pieceOf(next, "f1").x).toBeGreaterThan(2_000);
    expect(roomAround(next, pieceOf(next, "f1"))).toBeDefined();
  });
});

test("openings are pushed first, then pieces", () => {
  const plan = withPiece(withOpening(rectangle, "o1", TOP, 9_000), "f1", 9_250, 300);
  const next = after(plan, inwards(RIGHT, 1_500));
  expect(next.openings.get("o1")?.at).toBeLessThan(9_000);
  expect(placeOf(next)).toEqual({ x: 7_750, y: 300 });
});

test("every piece finds its own place, in the same order as before", () => {
  let plan = withWall(rectangle, "s", [2_000, 5_000], [8_000, 5_000]);
  for (let i = 0; i < 6; i++) plan = withPiece(plan, `f${i + 1}`, 1_000 + i * 1_600, i % 2 ? 300 : 3_000);
  const next = after(plan, inwards(TOP, 500));
  expect([...next.pieces.keys()]).toEqual([...plan.pieces.keys()]);
  expect([...next.pieces.values()].map(({ y }) => y)).toEqual([3_000, 800, 3_000, 800, 3_000, 800]);
});

test("a wall that is upright except for a rounding still pushes a piece aside", () => {
  // Found by random edits: three walls meet at a corner with odd numbers, and an end of the upright one was lost.
  const top = -2_244.997_483_133_334_8;
  const partition = { kind: "partition", thickness: 70 } as const;
  let plan = withWall(startingPlan("blank"), "across", [-5.363_761_165_557_309e-66, top], [10_000, top], { thickness: 70, reference: "right" });
  plan = withWall(plan, "slanted", "across-a", [5_000, 4_000.000_000_000_000_5], partition);
  plan = withWall(plan, "upright", [0, 9_000], "across-a", partition);
  plan = withPiece(plan, "f1", 485, 4_500, { width: 900, depth: 900, angle: 270 });
  const next = after(plan, call("set-thickness", { wall: "upright", thickness: 300 }));
  expect(placeOf(next)).toEqual({ x: 600, y: 4_500 });
});

describe("a wall that goes exactly half a millimetre into a piece", () => {
  // As far as is accepted. Found by random edits: a rounding made the change accepted, and the saved project damaged.
  const expectWhole = (plan: Plan) => {
    expect(problemIn(plan)).toBeUndefined();
    const read = readProject(writeProject(plan));
    expect("plan" in read && samePlan(read.plan, plan)).toBe(true);
  };

  test("leaves a plan that can be opened again, when a size is shared between both sides", () => {
    const plan = withPiece(partitioned(), "f1", 300, 300, { kind: "base-cabinet", width: 600, depth: 600, height: 900, angle: 180 });
    const next = after(plan, call("set-size", { wall: TOP, side: "right", from: "c1", to: "p-a", length: 3_964, moves: "both", keepAngles: true }));
    expect(next.corners.get("c1")?.x).toBeCloseTo(0.5, 6);
    expectWhole(next);
  });

  test("does so with any sizes, places and angles", async () => {
    const sizes = fc.record({ width: fc.integer({ min: 300, max: 2_400 }), depth: fc.integer({ min: 300, max: 1_000 }), angle: fc.constantFrom(0, 90, 180, 270, 30, 45, 200.5), by: fc.constantFrom(0.5, 0.499_999_999, 0.500_000_001, 0.500_4, 0.51, 0.52), start: fc.integer({ min: 0, max: 3_000 }) });
    await fc.assert(
      fc.property(sizes, ({ width, depth, angle, by, start }) => {
        const moved = after(rectangle, inwards(TOP, start + 0.1));
        const [sin, cos] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
        // Touches the wall with its side or its corner.
        const y = start + 0.1 + (Math.abs(width * sin) + Math.abs(depth * cos)) / 2;
        expectWhole(after(withPiece(moved, "f1", 5_000, y, { width, depth, angle }), inwards(TOP, by)));
      }),
      { numRuns: 1_000 },
    );
  });
});
