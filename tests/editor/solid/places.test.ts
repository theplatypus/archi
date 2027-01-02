// Where the lines around something in the home are. See FR-028 of the 3D view.
import { expect, test } from "vitest";
import type { Plan } from "../../../src/core";
import { NO_MARKS, changesBetween } from "../../../src/editor/changes";
import { outlinesOf } from "../../../src/editor/solid/places";
import { BOTTOM, TOP, partitioned, pieceOf, rectangle, withLevels, withOpening, withPiece, withStep, without } from "../../core/build";

const CEILING = 2_500;
const between = (before: Plan, after: Plan) => outlinesOf(after, CEILING, changesBetween(before, after));
/** The heights of each of its lines, from the lowest to the highest. */
const heightsOf = (lines: readonly (readonly (readonly [number, number, number])[])[]) => [...new Set(lines.flat().map(([, up]) => up))].toSorted((a, b) => a - b);

test("a new wall is outlined at its top and its foot, and nothing that only follows it", () => {
  const found = between(rectangle, partitioned());
  expect(found.map(({ key }) => key)).toEqual(["wall p"]);
  expect(heightsOf(found[0]?.lines ?? [])).toEqual([0, 2_500]);
});

test("an opening on both faces of its wall, and a piece around its foot and its top", () => {
  const after = withPiece(withOpening(rectangle, "w", TOP, 3_000), "s", 5_000, 4_000, { kind: "wall-cabinet", width: 600, depth: 400, height: 700, aboveFloor: 1_400 });
  const [opening, piece] = between(rectangle, after);
  expect([opening?.key, piece?.key]).toEqual(["opening w", "piece s"]);
  expect(opening?.lines).toHaveLength(2);
  const { bottom = 0, height = 0 } = after.openings.get("w") ?? {};
  expect(heightsOf(opening?.lines ?? [])).toEqual([bottom, bottom + height]);
  expect(heightsOf(piece?.lines ?? [])).toEqual([1_400, 2_100]);
  expect(piece?.lines[0]?.map(([x, , y]) => [x, y])).toEqual(expect.arrayContaining([[4_700, 3_800], [5_300, 4_200]]));
  expect(between(after, { ...after, pieces: new Map(after.pieces).set("s", { ...pieceOf(after, "s"), aboveFloor: 0 }) }).map(({ key }) => key)).toEqual(["piece s"]);
});

test("a step upright, and a level at its height", () => {
  const after = withLevels(withStep(rectangle, "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [7_000, 4_000, 300]);
  const found = between(rectangle, after);
  expect(found.map(({ key, lines }) => [key, heightsOf(lines)])).toEqual([["step t", [0, 300]], ["level 0", [300]]]);
});

test("nothing for what is gone since", () => {
  const marks = { ...NO_MARKS, walls: ["p"], openings: ["o"], pieces: ["s"], steps: ["t"], levels: [{ x: 90_000, y: 0 }] };
  expect(outlinesOf(without(partitioned(), "p"), CEILING, marks)).toEqual([]);
});
