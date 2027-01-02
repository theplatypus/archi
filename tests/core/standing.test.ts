// What furniture and openings stand on, and what stays where it is when a level changes (FR-033 to FR-035, SC-005).
import { describe, expect, test } from "vitest";
import { type Floor, type Opening, type Plan, aboveFloorOf, besideOpening, coveringsIn, tooTallIn, underPiece } from "../../src/core";
import { BOTTOM, TOP, partitioned, pieceOf, rectangle, runOn, withLevels, withOpening, withPiece, withStep } from "./build";

function after(plan: Plan, name: string, input: object): Plan {
  const ran = runOn(plan, { name, input });
  if ("refusal" in ran) throw new Error(ran.refusal.message);
  return ran.plan;
}
const opening = (plan: Plan, id = "o1"): Opening => {
  const found = plan.openings.get(id);
  if (!found) throw new Error(id);
  return found;
};
const above = (plan: Plan, id = "o1") => aboveFloorOf(plan, opening(plan, id));
const beside = (plan: Plan, id = "o1") => besideOpening(plan, opening(plan, id)).height;
const tooTall = (plan: Plan, ceiling = 2_500) => tooTallIn({ id: "s1", ceiling, thickness: 200, plan } as Floor).map(({ message }) => message);

/** 3 m on the left at -30 cm, and the rest at +15 cm. */
const halves = withLevels(withStep(rectangle, "t1", [[3_000, 0], [3_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, -300], [6_000, 1_000, 150]);

describe("what a piece stands on", () => {
  // A wardrobe of 150 by 60 cm.
  const at = (x: number, angle = 0, plan = halves) => underPiece(withPiece(plan, "f1", x, 4_000, { angle }), pieceOf(withPiece(plan, "f1", x, 4_000, { angle }), "f1")).height;

  test("its level, or the highest one that touches it", () => {
    expect([at(1_500), at(6_000), at(2_500), at(3_500)]).toEqual([-300, 150, 150, 150]);
    // Exactly against the step, it is on one side only.
    expect([at(2_250), at(2_251), at(2_700, 90), at(2_750, 90)]).toEqual([-300, 150, -300, 150]);
  });

  test("a platform that is smaller than the piece", () => {
    const small = withLevels(withStep(rectangle, "t1", [[4_900, 3_900], [5_100, 3_900], [5_100, 4_100], [4_900, 4_100]]), [5_000, 4_000, 200]);
    expect([at(5_000, 0, small), at(5_600, 0, small), at(6_000, 0, small)]).toEqual([200, 200, 0]);
  });

  test("the main height outside every room", () => expect(at(15_000)).toBe(0));
});

describe("what an opening stands on", () => {
  test("the highest level along its width", () => {
    const on = (x: number) => beside(withOpening(halves, "o1", TOP, x, "door"));
    expect([on(2_000), on(2_548), on(2_600), on(5_000)]).toEqual([-300, -300, 150, 150]);
  });

  test("on both sides of its wall", () => {
    const rooms = withLevels(withOpening(partitioned(), "o1", "p", 4_000, "door"), [1_000, 1_000, -200], [8_000, 1_000, 300]);
    expect(beside(rooms)).toBe(300);
    expect(beside(withLevels(rooms, [1_000, 1_000, -200]))).toBe(0);
    expect(beside(withLevels(rooms, [1_000, 1_000, -200], [8_000, 1_000, -100]))).toBe(-100);
  });

  test("a new one has its usual or given height above it", () => {
    const place = (kind: string, more = {}) => opening(after(halves, "place-opening", { wall: TOP, at: 1_500, kind, ...more })).bottom;
    expect([place("window"), place("door"), place("plain"), place("door", { aboveFloor: 100 })]).toEqual([600, -300, -300, -200]);
  });

  test("a typed height counts from it", () => {
    const plan = withOpening(halves, "o1", TOP, 1_500, "door");
    expect(above(plan)).toBe(300);
    expect(opening(after(plan, "set-opening", { opening: "o1", aboveFloor: 0 })).bottom).toBe(-300);
    // Only once it reaches the higher level, a wider one counts from that one.
    expect(opening(after(plan, "set-opening", { opening: "o1", aboveFloor: 0, width: 1_900, keeps: "start" })).bottom).toBe(-300);
    expect(opening(after(withOpening(halves, "o1", TOP, 2_000, "door"), "set-opening", { opening: "o1", aboveFloor: 0, width: 2_000, keeps: "start" })).bottom).toBe(150);
  });
});

describe("what stays", () => {
  const furnished = withPiece(withOpening(withOpening(halves, "o1", TOP, 1_500), "o2", TOP, 6_000, "door"), "f1", 1_500, 4_000, { aboveFloor: 100 });

  test("every place in a wall and every height of furniture, whatever a level or a step does", () => {
    for (const [name, input] of [
      ["set-level", { x: 1_000, y: 1_000, height: 1_000 }],
      ["set-level", { x: 6_000, y: 1_000, height: -2_000, ceiling: 3_000 }],
      ["move-step-line", { step: "t1", line: 1, distance: -4_000 }],
      ["delete-steps", { steps: ["t1"] }],
      ["add-step", { points: [{ step: "t1", x: 3_000, y: 4_000 }, { wall: "w2", distance: 4_000 }] }],
    ] as const) {
      const plan = after(furnished, name, input);
      expect(plan.openings, name).toEqual(furnished.openings);
      expect(plan.pieces, name).toEqual(furnished.pieces);
    }
  });

  test("a level raised past a window: its height is below 0, and nothing marks it", () => {
    const plan = withOpening(withLevels(rectangle), "o1", TOP, 5_000);
    const raised = after(plan, "set-level", { x: 1_000, y: 1_000, height: 200 });
    expect(above(raised)).toBe(700);
    const past = after(raised, "set-level", { x: 1_000, y: 1_000, height: 1_000 });
    expect(above(past)).toBe(-100);
    expect(tooTall(past)).toEqual([]);
    expect(above(after(past, "set-level", { x: 1_000, y: 1_000, height: 0 }))).toBe(900);
  });

  test("a door whose rooms both go down", () => {
    const door = withOpening(partitioned(), "o1", "p", 4_000, "door");
    const lower = after(after(door, "set-level", { x: 1_000, y: 1_000, height: -300 }), "set-level", { x: 8_000, y: 1_000, height: -300 });
    expect(above(lower)).toBe(300);
    expect(opening(after(lower, "set-opening", { opening: "o1", aboveFloor: 0 })).bottom).toBe(-300);
  });

  test("an opening that moves to another height keeps its place", () => {
    const moved = after(furnished, "move-opening", { opening: "o1", at: 8_000 });
    expect(opening(moved).bottom).toBe(900);
    expect([above(furnished), above(moved)]).toEqual([1_200, 750]);
  });
});

describe("sentences", () => {
  const why = (plan: Plan) => coveringsIn(plan).map(({ message }) => message);
  /** A window from 90 cm at 5 m, a platform that stays 5 cm away from its wall, and a piece of 80 cm on it. */
  const raised = (height: number, given = {}) => {
    const plan = withStep(rectangle, "t1", [[4_000, 50], [6_000, 50], [6_000, 2_000], [4_000, 2_000]]);
    return withPiece(withOpening(withLevels(plan, [5_000, 1_000, height]), "o1", TOP, 5_000), "f1", 5_000, 310, { kind: "chest-of-drawers", height: 800, ...given });
  };

  test("a piece that stands on another height than the window", () => {
    expect(why(raised(100))).toEqual([]);
    expect(why(raised(300))).toEqual(["The chest of drawers is 80 cm high and stands 30 cm higher, the window starts at 90 cm"]);
    expect(why(raised(1_000))).toEqual(["The chest of drawers is 80 cm high and stands 100 cm higher, the window starts at 90 cm"]);
    expect(why(raised(-300, { height: 1_300 }))).toEqual(["The chest of drawers is 130 cm high and stands 30 cm lower, the window starts at 90 cm"]);
    expect(why(raised(300, { aboveFloor: 700 }))).toEqual(["The chest of drawers is 70 cm above the floor and stands 30 cm higher, the window goes up to 210 cm"]);
    expect(why(raised(300, { aboveFloor: 400 }))).toEqual(["The chest of drawers is 120 cm high at its top and stands 30 cm higher, the window starts at 90 cm"]);
  });

  test("on the same height as the window, as without levels", () => {
    const plan = withPiece(withOpening(halves, "o1", TOP, 1_500), "f1", 1_500, 300, { kind: "chest-of-drawers", height: 1_300 });
    expect(why(plan)).toEqual(["The chest of drawers is 130 cm high, the window starts at 120 cm"]);
    // Raised up to the window, it is a French one.
    expect(why(withLevels(plan, [1_000, 1_000, 900]))).toEqual(["The chest of drawers is in front of the window"]);
    expect(why(withLevels(plan, [1_000, 1_000, 1_000]))).toEqual(["The chest of drawers is in front of the window"]);
  });

  test("too tall on a level, under its own ceiling or that of the floor", () => {
    const plan = (height: number, ceiling?: number) => withPiece(withLevels(rectangle, [1_000, 1_000, height, ceiling]), "f1", 5_000, 4_000, { height: 2_150 });
    expect(tooTall(plan(350))).toEqual([]);
    expect(tooTall(plan(600))).toEqual(["The wardrobe goes up to 215 cm, the ceiling is at 190 cm"]);
    expect(tooTall(plan(-600))).toEqual([]);
    expect(tooTall(plan(-600, 2_000))).toEqual(["The wardrobe goes up to 215 cm, the ceiling is at 200 cm"]);
    expect(tooTall(plan(2_000, 2_150))).toEqual([]);
  });

  test("the lowest of two ceilings counts", () => {
    const plan = withLevels(halves, [1_000, 1_000, -300, 2_000], [6_000, 1_000, 150]);
    // Up to 165 cm on the left alone, and across the step from 15 cm up.
    const on = (x: number) => tooTall(withPiece(plan, "f1", x, 4_000, { height: 1_900 }));
    expect([on(1_500), on(3_000), on(6_000)]).toEqual([[], ["The wardrobe goes up to 190 cm, the ceiling is at 155 cm"], []]);
    expect(tooTall(withOpening(plan, "o1", TOP, 3_000, "door"))).toEqual(["The door goes up to 195 cm, the ceiling is at 155 cm"]);
  });
});

test("every combination of levels, lower edges, heights and ceilings, in every order: marked exactly when the real heights meet", () => {
  const start = withPiece(withOpening(withStep(rectangle, "t1", [[3_500, 0], [3_500, 2_000], [6_500, 2_000], [6_500, 0]], TOP, TOP), "o1", TOP, 5_000), "f1", 5_000, 300);
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  let [covered, high, tried] = [0, 0, 0];
  for (const level of [-300, 0, 200]) {
    for (const own of [undefined, 2_000] as const) {
      for (const edge of [0, 400, 900]) {
        for (const [size, up] of [[500, 0], [900, 0], [901, 0], [2_300, 0], [600, 1_500], [300, 2_000]] as const) {
          const changes = [
            ["set-level", { x: 5_000, y: 1_000, height: level, ceiling: own ?? "floor" }],
            ["set-opening", { opening: "o1", aboveFloor: edge }],
            ["set-piece", { piece: "f1", height: size, aboveFloor: up }],
          ] as const;
          const order = orders[tried++ % orders.length] ?? [];
          const plan = order.reduce((before, i) => {
            const [name, input] = changes[i] ?? changes[0];
            return after(before, name, input);
          }, start);
          // The real heights, from the main height of the floor. An edge that was typed first has stayed in the wall.
          const sill = order.indexOf(0) < order.indexOf(1) ? level + edge : edge;
          const [low, top, ceiling] = [level + up, level + up + size, own === undefined ? 2_500 : level + own];
          const covers = low < sill + 1_200 && top > sill;
          const over = (sill + 1_200 > ceiling ? 1 : 0) + (top > ceiling ? 1 : 0);
          expect([opening(plan).bottom, coveringsIn(plan).length, tooTall(plan).length], JSON.stringify({ level, own, edge, size, up, order })).toEqual([sill, covers ? 1 : 0, over]);
          covered += covers ? 1 : 0;
          high += over;
        }
      }
    }
  }
  expect(tried).toBe(108);
  for (const count of [covered, high]) expect(count).toBeGreaterThan(20);
  expect(covered).toBeLessThan(tried - 20);
});
