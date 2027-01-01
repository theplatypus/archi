// What goes higher than the ceiling. See "Too tall" in data-model.md of several levels.
import { describe, expect, test } from "vitest";
import { type Floor, type Opening, type Plan, newTooTall, tooTallIn } from "../../src/core";
import { describe as describeHome } from "../../src/core/commands/describe-plan";
import { LEFT, TOP, homeWith, rectangle, withOpening, withPiece, withWall } from "./build";

const floor = (plan: Plan, ceiling = 2_500): Floor => ({ id: "s1", ceiling, thickness: 200, plan });
const found = (plan: Plan, ceiling?: number) => tooTallIn(floor(plan, ceiling)).map(({ piece, opening }) => piece ?? opening);
const withSizes = (plan: Plan, id: string, given: object): Plan => ({ ...plan, openings: new Map(plan.openings).set(id, { ...plan.openings.get(id), ...given } as Opening) });

describe("which", () => {
  test.each([[1_999, 1], [2_000, 0], [2_000.005, 0], [2_001, 0]])("a piece of 2,000 under a ceiling at %d", (ceiling, count) => {
    expect(found(withPiece(rectangle, "f1", 5_000, 4_000, { height: 2_000 }), ceiling)).toHaveLength(count);
  });

  test("its height above the floor counts", () => {
    const hung = withPiece(rectangle, "f1", 5_000, 4_000, { height: 700, aboveFloor: 1_850 });
    expect(found(hung)).toEqual(["f1"]);
    expect(found(hung, 2_550)).toEqual([]);
  });

  test("not outside every room", () => {
    expect(found(withPiece(rectangle, "f1", 20_000, 4_000, { height: 3_000 }))).toEqual([]);
  });

  test.each(["door", "plain"] as const)("a %s, from the floor", (kind) => {
    const plan = withOpening(rectangle, "o1", TOP, 5_000, kind);
    expect(found(plan, 2_099)).toEqual(["o1"]);
    expect(found(plan, 2_100)).toEqual([]);
  });

  test("a window, from its bottom, a French one too", () => {
    const plan = withOpening(rectangle, "o1", TOP, 5_000);
    expect(found(plan, 2_099)).toEqual(["o1"]);
    expect(found(plan, 2_100)).toEqual([]);
    expect(found(withSizes(plan, "o1", { aboveFloor: 0, height: 2_150 }), 2_149)).toEqual(["o1"]);
  });

  test("not an opening in a wall without a room beside it", () => {
    const plan = withOpening(withWall(rectangle, "a", [15_000, 0], [15_000, 5_000]), "o1", "a", 2_500, "door");
    expect(found(plan, 2_000)).toEqual([]);
  });
});

test("the sentences", () => {
  let plan = withPiece(withPiece(rectangle, "f1", 2_000, 4_000, { height: 2_000 }), "f2", 7_000, 4_000, { height: 2_000, name: "old one" });
  plan = withOpening(withOpening(withOpening(plan, "o1", TOP, 2_000, "door"), "o2", TOP, 5_000), "o3", LEFT, 4_000, "plain");
  expect(tooTallIn(floor(plan, 1_900)).map(({ message }) => message)).toEqual([
    "The wardrobe goes up to 200 cm, the ceiling is at 190 cm",
    "old one goes up to 200 cm, the ceiling is at 190 cm",
    "The door goes up to 210 cm, the ceiling is at 190 cm",
    "The window goes up to 210 cm, the ceiling is at 190 cm",
    "The opening goes up to 210 cm, the ceiling is at 190 cm",
  ]);
  const [described] = describeHome({ floors: [floor(plan, 1_900)], ground: "s1" }).floors;
  expect(described).toMatchObject({ tooTall: [{ piece: "f1", message: "The wardrobe goes up to 200 cm, the ceiling is at 190 cm" }, {}, { opening: "o1" }, {}, {}] });
});

describe("what is new after a change", () => {
  const high = withPiece(rectangle, "f1", 5_000, 4_000, { height: 2_000 });
  const names = (list: readonly { piece?: string; opening?: string }[]) => list.map(({ piece, opening }) => piece ?? opening);

  test("a lower ceiling", () => {
    expect(names(newTooTall(floor(high), floor(high, 1_900)))).toEqual(["f1"]);
    expect(newTooTall(floor(high, 1_900), floor(high, 1_800))).toEqual([]);
    expect(newTooTall(floor(high, 1_900), floor(high))).toEqual([]);
  });

  test("another piece, a higher one, and one that comes into a room", () => {
    const low = floor(high, 1_900);
    expect(names(newTooTall(low, floor(withPiece(high, "f2", 2_000, 4_000, { height: 1_950 }), 1_900)))).toEqual(["f2"]);
    const outside = floor(withPiece(rectangle, "f1", 20_000, 4_000, { height: 2_000 }), 1_900);
    expect(names(newTooTall(outside, low))).toEqual(["f1"]);
  });

  test("on a new floor, and for another piece with the id of one that is gone", () => {
    const low = floor(high, 1_900);
    expect(names(newTooTall(undefined, low))).toEqual(["f1"]);
    expect(names(newTooTall(low, { ...low }, ["f1"]))).toEqual(["f1"]);
    expect(newTooTall(low, low)).toEqual([]);
  });
});

test("a home gives it for each floor", () => {
  const plan = withPiece(rectangle, "f1", 5_000, 4_000, { height: 2_600 });
  const { floors } = describeHome(homeWith([rectangle, plan]), "s2");
  expect(floors[0]).not.toHaveProperty("tooTall");
  expect(floors[1]).toMatchObject({ tooTall: [{ piece: "f1" }] });
});
