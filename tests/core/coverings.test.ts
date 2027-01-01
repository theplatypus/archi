// Which pieces are in front of an opening. See "Coverings" in data-model.md of furniture.
import { describe, expect, test } from "vitest";
import type { Opening, Piece, Plan } from "../../src/core/plan/model";
import { coveringsIn, newCoverings } from "../../src/core/plan/coverings";
import { problemIn } from "../../src/core/plan/rules";
import { TOP, partitioned, rectangle, withOpening, withPiece } from "./build";

/** Of 1,200 at 5 m along the top wall, from 900 to 2,100, unless given otherwise. */
const withWindow = (given: object = {}) => {
  const plan = withOpening(rectangle, "o1", TOP, 5_000, "window");
  return { ...plan, openings: new Map([["o1", { ...plan.openings.get("o1"), ...given } as Opening]]) };
};
const cabinet = (plan: Plan, given: Partial<Piece> = {}, id = "f1") => withPiece(plan, id, 5_000, 300, { kind: "base-cabinet", ...given });
const pairs = (plan: Plan) => coveringsIn(plan).map(({ piece, opening }) => `${piece} ${opening}`);
const covers = (plan: Plan) => pairs(plan).length > 0;
const sentence = (plan: Plan) => coveringsIn(plan)[0]?.message;

describe("heights", () => {
  // The window goes from 900 to 2,100.
  test.each([
    ["below", 0, 899, false],
    ["up to its bottom", 0, 900, false],
    ["just over its bottom", 0, 901, true],
    ["hanging, up to its bottom", 400, 500, false],
    ["hanging, over its bottom", 400, 501, true],
    ["in its middle", 1_200, 300, true],
    ["just under its top", 2_099, 700, true],
    ["from its top", 2_100, 700, false],
    ["above", 2_101, 700, false],
    ["over all of it", 0, 2_500, true],
  ])("a piece %s of a window: %d + %d", (_name, aboveFloor, height, isCovered) => {
    expect(covers(cabinet(withWindow(), { aboveFloor, height }))).toBe(isCovered);
  });

  test.each(["door", "plain"] as const)("anything on the floor covers a %s, unless it starts at its top", (kind) => {
    const plan = withOpening(rectangle, "o1", TOP, 5_000, kind);
    expect(covers(cabinet(plan, { height: 10 }))).toBe(true);
    expect(covers(cabinet(plan, { aboveFloor: 2_099 }))).toBe(true);
    expect(covers(cabinet(plan, { aboveFloor: 2_100 }))).toBe(false);
    expect(covers(cabinet(plan, { aboveFloor: 2_101 }))).toBe(false);
  });
});

test("the way a window opens changes no mark, only its heights count", () => {
  for (const type of ["single", "double", "sliding", "tilting", "fixed"]) {
    for (const opensTo of ["left", "right"]) {
      const given = { type, opensTo, hinges: "end", alsoTilts: true };
      expect(sentence(cabinet(withWindow(given), { height: 901 }))).toBe(sentence(cabinet(withWindow(), { height: 901 })));
      // Under its leaves, and where they open, but too far from the wall.
      expect(covers(cabinet(withWindow(given), { height: 900 }))).toBe(false);
      expect(covers(cabinet(withWindow(given), { height: 2_000, y: 401 }))).toBe(false);
      // A French window, which anything on the floor covers.
      expect(covers(cabinet(withWindow({ ...given, aboveFloor: 0, height: 2_150 }), { height: 10 }))).toBe(true);
    }
  }
});

describe("places", () => {
  const high = { height: 2_000 };

  test("up to 10 cm from the wall", () => {
    expect(covers(cabinet(withWindow(), { ...high, y: 399 }))).toBe(true);
    expect(covers(cabinet(withWindow(), { ...high, y: 400 }))).toBe(false);
  });

  test("beside the window, exactly in line with its edge, isn't in front of it", () => {
    // The window goes from 4,400 to 5,600, and the cabinet is 600 wide.
    expect(covers(cabinet(withWindow(), { ...high, x: 4_100 }))).toBe(false);
    expect(covers(cabinet(withWindow(), { ...high, x: 4_102 }))).toBe(true);
    expect(covers(cabinet(withWindow(), { ...high, x: 5_900 }))).toBe(false);
    expect(covers(cabinet(withWindow(), { ...high, x: 5_898 }))).toBe(true);
  });

  test("at an angle, a corner of the piece is enough", () => {
    const half = 300 * Math.SQRT2;
    expect(covers(cabinet(withWindow(), { ...high, angle: 45, y: half + 1 }))).toBe(true);
    expect(covers(cabinet(withWindow(), { ...high, angle: 45, y: half + 100 }))).toBe(false);
  });

  test("on both sides of the wall", () => {
    const door = withOpening(partitioned(), "o1", "p", 4_000, "door");
    const beside = (x: number) => withPiece(door, "f1", x, 4_000, { angle: 90, width: 600, depth: 600 });
    expect(covers(beside(3_965 - 300))).toBe(true);
    expect(covers(beside(4_035 + 300))).toBe(true);
    expect(covers(beside(3_965 - 401))).toBe(false);
    expect(covers(beside(4_035 + 401))).toBe(false);
    expect(covers(cabinet(withWindow(), { ...high, y: -601 }))).toBe(true);
  });

  test("a wide piece covers two windows, and two pieces cover one", () => {
    const two = withOpening(withWindow(), "o2", TOP, 7_000);
    expect(pairs(cabinet(two, { ...high, x: 6_000, width: 2_000 }))).toEqual(["f1 o1", "f1 o2"]);
    const both = cabinet(cabinet(withWindow(), { ...high, x: 4_700 }), { ...high, x: 5_300 }, "f2");
    expect(pairs(both)).toEqual(["f1 o1", "f2 o1"]);
  });
});

describe("sentences", () => {
  test("say why, with both heights", () => {
    expect(sentence(cabinet(withWindow({ aboveFloor: 700 })))).toBe("The base cabinet is 90 cm high, the window starts at 70 cm");
    const cupboard = (aboveFloor: number, window: object) => sentence(cabinet(withWindow(window), { kind: "wall-cabinet", aboveFloor, height: 700, depth: 350, y: 175 }));
    expect(cupboard(1_450, { aboveFloor: 2_000 })).toBe("The wall cabinet is 215 cm high at its top, the window starts at 200 cm");
    expect(cupboard(1_450, {})).toBe("The wall cabinet is 145 cm above the floor, the window goes up to 210 cm");
  });

  test("are shorter for a door and a plain opening", () => {
    expect(sentence(cabinet(withOpening(rectangle, "o1", TOP, 5_000, "door"), { kind: "wardrobe", width: 1_500 }))).toBe("The wardrobe is in front of the door");
    expect(sentence(cabinet(withOpening(rectangle, "o1", TOP, 5_000, "plain"), { kind: "tv-unit", depth: 400, y: 200 }))).toBe("The TV unit is in front of the opening");
  });

  test("are as short for a French window and a piece on the floor", () => {
    const french = withWindow({ aboveFloor: 0, height: 2_150 });
    expect(sentence(cabinet(french))).toBe("The base cabinet is in front of the window");
    expect(sentence(cabinet(french, { kind: "wall-cabinet", aboveFloor: 1_450, height: 700, depth: 350, y: 175 }))).toBe("The wall cabinet is 145 cm above the floor, the window goes up to 215 cm");
  });

  test("call a piece by its name, exactly as it was typed", () => {
    expect(sentence(cabinet(withOpening(rectangle, "o1", TOP, 5_000, "door"), { name: "the old one" }))).toBe("the old one is in front of the door");
  });
});

test("covering is only a warning", () => {
  expect(problemIn(cabinet(withWindow(), { height: 2_000 }))).toBeUndefined();
});

test("the new ones between two plans are those that weren't there", () => {
  const before = cabinet(withWindow(), { height: 2_000 });
  const after = cabinet(before, { height: 2_000, x: 5_300 }, "f2");
  expect(newCoverings(before, after).map(({ piece }) => piece)).toEqual(["f2"]);
  expect(newCoverings(after, before)).toEqual([]);
  // The same pair with another reason isn't new.
  expect(newCoverings(before, cabinet(before, { height: 2_100 }))).toEqual([]);
});
