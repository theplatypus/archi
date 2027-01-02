// Pulling a piece along one line, without a screen. See "Gesture: pulling a piece" in data-model.md of the 3D view.
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Plan, LIMITS, Session, call, directionsOf, dot, roomAround, subtract, underPiece, wallUnder } from "../../src/core";
import { type PullAxis, type Pulling, pull, startPulling } from "../../src/editor/pulling";
import { Editor } from "../../src/editor/store";
import { BOTTOM, OneFloor, TOP, homeOf, partitioned, pieceOf, rectangle, withLevels, withOpening, withPiece, withStep, withWall } from "../core/build";

const CEILING = 2_500;
const user = { kind: "user" } as const;

function pulled(plan: Plan, axis: PullAxis, by: number, { within = 0, ceiling = CEILING, id = "s" } = {}): Pulling {
  const start = startPulling(plan, id, axis);
  if (!start) throw new Error("Nothing was taken.");
  return pull(new OneFloor(plan).on("s1"), start, by, { within, ceiling });
}
const placeIn = ({ preview }: Pulling, id = "s") => {
  const { x, y, angle, aboveFloor } = pieceOf(preview, id);
  return { x, y, angle, aboveFloor };
};

/** 200 by 90 cm, and 80 high. */
const sofa = { kind: "sofa", width: 2_000, depth: 900, height: 800 } as const;
const room = withPiece(rectangle, "s", 5_000, 4_000, sofa);

describe("along the floor", () => {
  test("only its place on that line changes, by whole centimetres", () => {
    expect(placeIn(pulled(room, "width", 1_234))).toEqual({ x: 6_230, y: 4_000, angle: 0, aboveFloor: 0 });
    expect(placeIn(pulled(room, "width", -1_234))).toMatchObject({ x: 3_770, y: 4_000 });
    // Its sides are on the grid, and 45 cm from its middle.
    expect(placeIn(pulled(room, "depth", 996))).toMatchObject({ x: 5_000, y: 5_000 });
    expect(pulled(room, "width", 1_234)).toMatchObject({ guides: [], transaction: { label: "Move piece", commands: [{ name: "move-piece" }] } });
  });

  test("a turned piece stays on its own line", () => {
    const turned = withPiece(rectangle, "s", 5_000, 4_000, { ...sofa, angle: 30 });
    for (const [axis, by] of [["width", 700], ["depth", -900]] as const) {
      const moved = pieceOf(pulled(turned, axis, by).preview, "s");
      const { across, front } = directionsOf(moved);
      const gone = subtract(moved, pieceOf(turned, "s"));
      expect(moved.angle).toBe(30);
      expect(dot(gone, axis === "width" ? front : across)).toBeCloseTo(0, 5);
      expect(dot(gone, axis === "width" ? across : front)).toBeCloseTo(by, -2);
    }
  });

  test("walls and the sides of other pieces attract it, with their line, and it never turns", () => {
    // The left wall begins at 0 and the piece has its middle at 100 cm then.
    const atWall = pulled(room, "width", -3_950, { within: 100 });
    expect(placeIn(atWall)).toMatchObject({ x: 1_000, y: 4_000, angle: 0 });
    expect(atWall.guides).toEqual([{ through: { x: 0, y: 4_000 }, direction: expect.objectContaining({ x: expect.closeTo(0) as number }) as unknown }]);
    const beside = withPiece(room, "t", 7_000, 4_603, { kind: "table", width: 1_000, depth: 1_000 });
    const inLine = pulled(beside, "depth", 620, { within: 60 });
    // Both fronts.
    expect(placeIn(inLine).y).toBeCloseTo(4_653);
    expect(inLine.guides).toHaveLength(1);
    expect(placeIn(pulled(beside, "depth", 500, { within: 0 })).y).toBeCloseTo(4_500);
  });

  test("goes up to what is in the way, and says why only when the pointer is far", () => {
    const near = pulled(room, "width", -4_300);
    expect(placeIn(near)).toMatchObject({ x: 1_000 });
    expect(near.reason).toBeUndefined();
    expect(pulled(room, "width", -6_500)).toMatchObject({ reason: "No space here for the sofa" });
    expect(placeIn(pulled(room, "width", -6_500)).x).toBeCloseTo(1_000);
    expect(placeIn(pulled(room, "width", -90_000)).x).toBeCloseTo(1_000);
  });

  test("through a wall into the next room, and never out of the home", () => {
    const two = withPiece(partitioned(), "s", 6_000, 4_000, sofa);
    expect(placeIn(pulled(two, "width", -1_800)).x).toBeCloseTo(5_035);
    expect(placeIn(pulled(two, "width", -2_400)).x).toBeCloseTo(2_965);
    expect(placeIn(pulled(two, "width", -4_000)).x).toBeCloseTo(2_000);
    for (const by of [-9_000, 9_000]) {
      const place = placeIn(pulled(two, "width", by));
      expect(roomAround(two, place)).toBeDefined();
    }
  });

  test("against a wall at an angle, it touches it", () => {
    const slanted = withPiece(withWall(rectangle, "a", [6_000, 0, TOP], [9_000, 8_000, BOTTOM]), "s", 3_000, 4_000, sofa);
    const at = placeIn(pulled(slanted, "width", 3_500));
    const moved = { ...pieceOf(slanted, "s"), x: at.x };
    expect(wallUnder(slanted, moved)).toBeUndefined();
    expect(wallUnder(slanted, { ...moved, x: at.x + 1 })).toBe("a");
  });

  test("finds a gap that is exactly as wide as the piece", () => {
    const gap = withPiece(withWall(withWall(rectangle, "a", [4_000, 0, TOP], [4_000, 8_000, BOTTOM], { thickness: 100 }), "b", [6_100, 0, TOP], [6_100, 8_000, BOTTOM], { thickness: 100 }), "s", 8_000, 4_000, sofa);
    expect(placeIn(pulled(gap, "width", -2_900)).x).toBeCloseTo(5_050);
  });

  test("onto another level, it goes up with it and keeps its height above it", () => {
    const levels = withLevels(withStep(withPiece(rectangle, "s", 2_000, 4_000, { ...sofa, aboveFloor: 100 }), "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 300]);
    const { preview } = pulled(levels, "width", 5_500);
    expect(pieceOf(preview, "s")).toMatchObject({ x: 7_500, aboveFloor: 100 });
    expect(underPiece(preview, pieceOf(preview, "s")).height).toBe(300);
  });

  test("outside the home, it may go anywhere that is free", () => {
    const outside = withPiece(rectangle, "s", 13_000, 4_000, sofa);
    expect(placeIn(pulled(outside, "width", 2_000)).x).toBe(15_000);
    expect(placeIn(pulled(outside, "width", -1_700)).x).toBeCloseTo(11_300);
  });
});

describe("up", () => {
  const cabinet = withPiece(rectangle, "s", 5_000, 300, { kind: "wall-cabinet", width: 600, depth: 350, height: 700, aboveFloor: 1_400 });

  test("only its height changes, to whole centimetres, and stops at the floor and the ceiling", () => {
    const up = pulled(cabinet, "up", 123);
    expect(placeIn(up)).toEqual({ x: 5_000, y: 300, angle: 0, aboveFloor: 1_520 });
    expect(up.transaction).toMatchObject({ label: "Move piece", commands: [{ name: "set-piece" }] });
    expect(placeIn(pulled(cabinet, "up", 500)).aboveFloor).toBe(1_800);
    expect(pulled(cabinet, "up", 500).reason).toBeUndefined();
    expect(pulled(cabinet, "up", 900)).toMatchObject({ reason: "The ceiling is in the way" });
    expect(placeIn(pulled(cabinet, "up", -5_000)).aboveFloor).toBe(0);
  });

  test("floor, ceiling, pieces nearby and windows attract it", () => {
    const beside = withOpening(withPiece(withPiece(cabinet, "low", 5_000, 400, { kind: "base-cabinet", width: 600, depth: 600, height: 904 }), "next", 5_900, 300, { kind: "wall-cabinet", width: 600, depth: 350, height: 655, aboveFloor: 1_503 }), "w", TOP, 3_900);
    for (const [by, aboveFloor, level] of [
      [-1_390, 0, 0],
      [390, 1_800, 2_500],
      // On top of the cabinet under it.
      [-490, 904, 904],
      // In line with the top, then with the bottom of the one beside it.
      [65, 1_458, 2_158],
      [110, 1_503, 1_503],
      // Under it.
      [-590, 803, 1_503],
      // Under the window.
      [-1_205, 200, 900],
    ] as const) {
      const found = pulled(beside, "up", by, { within: 15 });
      expect([placeIn(found).aboveFloor, found.level], String(by)).toEqual([aboveFloor, level]);
      expect(pulled(beside, "up", by).level).toBeUndefined();
    }
    // Too far away to matter.
    const far = withPiece(cabinet, "far", 9_000, 7_000, { kind: "wall-cabinet", height: 655, aboveFloor: 1_503 });
    expect(pulled(far, "up", 110, { within: 15 }).level).toBeUndefined();
  });

  test("the lowest ceiling over it counts, from the level under it", () => {
    const levels = withLevels(withStep(withPiece(rectangle, "s", 8_000, 4_000, sofa), "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 300]);
    expect(placeIn(pulled(levels, "up", 5_000)).aboveFloor).toBe(2_500 - 300 - 800);
    const lower = withLevels(levels, [8_000, 4_000, 300, 2_000]);
    expect(placeIn(pulled(lower, "up", 5_000)).aboveFloor).toBe(1_200);
  });

  test("a piece that is too tall already only goes down", () => {
    const tall = withPiece(rectangle, "s", 5_000, 4_000, { ...sofa, height: 2_400, aboveFloor: 300 });
    expect(placeIn(pulled(tall, "up", 200)).aboveFloor).toBe(300);
    expect(placeIn(pulled(tall, "up", -100)).aboveFloor).toBe(200);
  });
});

test("any pull changes one thing only, and the plan accepts the same place", async () => {
  const plan = withWall(withPiece(withPiece(partitioned(), "t", 8_500, 6_000, { kind: "table", angle: 20 }), "u", 1_500, 1_500, { kind: "chair" }), "d", [5_500, 0, TOP], [7_500, 8_000, BOTTOM], { thickness: 120 });
  let moved = 0;
  await fc.assert(
    fc.property(
      fc.constantFrom("t", "u"),
      fc.constantFrom<PullAxis>("width", "depth", "up"),
      fc.integer({ min: 0, max: 359 }),
      fc.array(fc.integer({ min: -12_000, max: 12_000 }), { minLength: 1, maxLength: 4 }),
      fc.constantFrom(0, 90),
      (id, axis, angle, all, within) => {
        const given = { ...plan, pieces: new Map(plan.pieces).set(id, { ...pieceOf(plan, id), angle }) };
        if (wallUnder(given, pieceOf(given, id))) return;
        const session = new OneFloor(given);
        let mode = startPulling(given, id, axis);
        for (const by of all) mode = mode && pull(session.on("s1"), mode, by, { within, ceiling: CEILING });
        if (!mode) throw new Error("Nothing was taken.");
        const [before, after] = [pieceOf(given, id), pieceOf(mode.preview, id)];
        const { across, front } = directionsOf(before);
        const gone = subtract(after, before);
        expect(Math.abs(dot(gone, across))).toBeLessThan(axis === "width" ? Infinity : 1e-3);
        expect(Math.abs(dot(gone, front))).toBeLessThan(axis === "depth" ? Infinity : 1e-3);
        if (axis !== "up") expect(after.aboveFloor).toBe(before.aboveFloor);
        else expect(after.aboveFloor).toBeLessThanOrEqual(LIMITS.aboveFloor.max);
        expect({ ...after, x: 0, y: 0, aboveFloor: 0 }).toEqual({ ...before, x: 0, y: 0, aboveFloor: 0 });
        expect(roomAround(given, after) === undefined).toBe(roomAround(given, before) === undefined);
        if (!mode.transaction) {
          expect(after).toEqual(before);
          return;
        }
        moved += 1;
        const { x, y, aboveFloor } = after;
        const answer = session.run({ commands: [call("move-piece", { piece: id, place: { x, y } }), call("set-piece", { piece: id, aboveFloor })], origin: user });
        expect(answer.status).toBe("accepted");
      },
    ),
    { numRuns: 300 },
  );
  expect(moved).toBeGreaterThan(100);
});

describe("in the editor", () => {
  function open(plan: Plan = room) {
    const editor = new Editor(new Session(homeOf(plan)));
    editor.showSolid();
    editor.selectPiece("s");
    return { editor, state: editor.getState, steps: () => editor.session.history.done };
  }

  test("letting go is one step with its name, and undo puts it back", () => {
    const { editor, state, steps } = open();
    const before = state().home;
    editor.grabArrow("width");
    for (const by of [100, 500, 900]) editor.pull(by, 0.05);
    expect(state().home).toBe(before);
    editor.drop();
    expect(state()).toMatchObject({ mode: { kind: "idle" }, piece: "s", shows: "solid" });
    expect(pieceOf(state().plan, "s").x).toBe(5_900);
    expect(steps()).toMatchObject([{ label: "Move piece" }]);
    editor.undo();
    expect(state().home).toEqual(before);
  });

  test("there is none without a change, after going back, or after Escape", () => {
    const { editor, state, steps } = open();
    editor.grabArrow("width");
    editor.drop();
    editor.grabArrow("depth");
    editor.pull(800, 0.05);
    editor.pull(0, 0.05);
    editor.drop();
    editor.grabArrow("up");
    editor.pull(800, 0.05);
    editor.escape();
    editor.pull(900, 0.05);
    editor.drop();
    expect(steps()).toEqual([]);
    expect(state()).toMatchObject({ mode: { kind: "idle" }, piece: "s" });
  });

  test("attracts as far as on the plan on screen, unless Snap is off or Alt is held", () => {
    const { editor, state } = open();
    const xAfter = (by: number, scale: number, freely = false) => {
      editor.grabArrow("width");
      editor.pull(by, scale, { freely });
      const { mode } = state();
      editor.escape();
      return mode.kind === "pulling-piece" ? pieceOf(mode.preview, "s").x : undefined;
    };
    // 8 pixels are 16 cm at 5 pixels for 1 m, and 4 cm at 20.
    expect(xAfter(-3_860, 0.05)).toBeCloseTo(1_000);
    expect(xAfter(-3_860, 0.2)).toBe(1_140);
    expect(xAfter(-3_860, 0.05, true)).toBe(1_140);
    editor.toggleSnap();
    expect(xAfter(-3_860, 0.05)).toBe(1_140);
  });

  test("only what is selected has arrows, and switching to the plan lets it go", () => {
    const { editor, state, steps } = open();
    editor.select([]);
    editor.grabArrow("width");
    expect(state().mode.kind).toBe("idle");
    editor.selectPiece("s");
    editor.grabArrow("width");
    editor.pull(500, 0.05);
    editor.showPlan();
    expect(state()).toMatchObject({ shows: "plan", mode: { kind: "idle" }, piece: "s" });
    expect(steps()).toEqual([]);
  });
});
