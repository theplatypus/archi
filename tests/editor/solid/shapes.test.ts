// Blocks and faces as triangles and lines. See contracts/shapes.md of the 3D view.
import { describe, expect, test } from "vitest";
import { type Point, contains } from "../../../src/core";
import { Shaper, fill } from "../../../src/editor/solid/shapes";
import { type Triangle, areaOf, dot, hits, linesOf, looking, minus, trianglesOf } from "./reading";

const at = (...places: readonly (readonly [number, number])[]): Point[] => places.map(([x, y]) => ({ x, y }));
const square = at([0, 0], [400, 0], [400, 300], [0, 300]);
const white = "#ffffff";

function block(outline: Point[], from = 0, to = 200, look = {}) {
  const shaper = new Shaper(outline[0] ?? { x: 0, y: 0 });
  shaper.block(outline, from, to, white, look);
  return shaper.done();
}

/** Of a shape without gaps whose faces all look outwards. */
const volumeOf = (triangles: readonly Triangle[]) => triangles.reduce((sum, triangle) => sum + dot(triangle[0], looking(triangle)) / 6, 0);

describe("a block", () => {
  test.each([
    ["a rectangle", square, 400 * 300],
    ["a rectangle the other way round", square.toReversed(), 400 * 300],
    ["slanted ends", at([0, 0], [500, 0], [400, 100], [-100, 100]), 500 * 100],
    ["a hollow corner", at([0, 0], [400, 0], [400, 100], [100, 100], [100, 300], [0, 300]), 400 * 100 + 100 * 200],
  ])("over %s is closed, and every face looks outwards", (_, outline, area) => {
    const shape = block(outline);
    expect(volumeOf(trianglesOf(shape))).toBeCloseTo(area * 200, -1);
    for (const triangle of trianglesOf(shape)) {
      const way = looking(triangle);
      const size = Math.hypot(...way);
      const middle = [0, 1, 2].map((k) => triangle.reduce((sum, place) => sum + (place[k] ?? 0), 0) / 3);
      const outwards = middle.map((value, k) => value + (way[k] ?? 0) / size);
      const [x = 0, up = 0, y = 0] = outwards;
      expect(up < 0 || up > 200 || !contains(outline, { x, y })).toBe(true);
    }
    expect(shape.box).toEqual({ from: [Math.min(...outline.map((p) => p.x)), 0, 0], to: [Math.max(...outline.map((p) => p.x)), 200, Math.max(...outline.map((p) => p.y))] });
  });

  test("has all of its edges, only the level ones, or none", () => {
    expect(linesOf(block(square))).toHaveLength(12);
    const level = linesOf(block(square, 0, 200, { lines: "level" }));
    expect(level).toHaveLength(8);
    for (const [a, b] of level) expect(a[1]).toBe(b[1]);
    expect(linesOf(block(square, 0, 200, { lines: "none" }))).toEqual([]);
  });

  test("without a height has nothing", () => expect(trianglesOf(block(square, 100, 100))).toEqual([]));

  test("keeps the colour of its top, and is darker where less light falls", () => {
    const { faces } = block(square, 0, 200, { top: "#ff0000", lines: "none" });
    const colours = Array.from({ length: faces.colours.length / 9 }, (_, i) => Array.from(faces.colours.subarray(i * 9, i * 9 + 3)));
    expect(colours.slice(0, 2)).toEqual([[1, 0, 0], [1, 0, 0]]);
    const bright = new Set(colours.slice(2).map(([red]) => red?.toFixed(3)));
    // Below, and each of the four sides.
    expect(bright.size).toBe(5);
  });

  test("made of glass isn't among the faces", () => {
    const shape = block(square, 0, 200, { isGlass: true });
    expect([trianglesOf(shape), trianglesOf(shape, "glass")].map(({ length }) => length)).toEqual([0, 12]);
  });

  test("is as exact 10 km away", () => {
    const far = square.map(({ x, y }) => ({ x: x + 9_999_000.25, y: y - 9_999_000.25 }));
    const { box } = block(far);
    expect(box.from[0]).toBeCloseTo(9_999_000.25, 3);
    expect(box.to[2]).toBeCloseTo(-9_998_700.25, 3);
  });
});

describe("filling an outline", () => {
  const inPlan = ([a, b, c]: readonly [Point, Point, Point]): Triangle => [[a.x, 0, a.y], [b.x, 0, b.y], [c.x, 0, c.y]];
  const areaIn = (triangles: ReturnType<typeof fill>) => triangles.reduce((sum, triangle) => sum + areaOf(inPlan(triangle)), 0);
  const covers = (triangles: ReturnType<typeof fill>, x: number, y: number) => hits(triangles.map(inPlan), [x, 1, y], [0, -1, 0]).length;

  test("leaves its holes out, also when they touch its edge or each other", () => {
    const holes = [at([50, 50], [150, 50], [150, 150], [50, 150]), at([150, 50], [200, 50], [200, 150], [150, 150]), at([300, 100], [400, 100], [400, 200], [300, 200])];
    const filled = fill(square, holes);
    expect(areaIn(filled)).toBeCloseTo(400 * 300 - 150 * 100 - 100 * 100, 3);
    expect([covers(filled, 100, 101), covers(filled, 175, 101), covers(filled, 350, 151), covers(filled, 251, 101)]).toEqual([0, 0, 0, 1]);
  });

  test("takes only what is on the right of an outline that crosses itself, or both", () => {
    // Like a bow tie: the left part turns right, the other one left.
    const tie = at([0, 0], [200, 200], [200, 0], [0, 200]).toReversed();
    const [one, both] = [fill(tie), fill(tie, [], true)];
    expect([areaIn(one), areaIn(both)]).toEqual([expect.closeTo(10_000, 3), expect.closeTo(20_000, 3)]);
  });

  test("has nothing for a line, or for a single point", () => {
    expect(areaIn(fill(at([0, 0], [100, 0], [200, 0])))).toBe(0);
    expect(fill(at([1, 1]))).toEqual([]);
    expect(fill([])).toEqual([]);
  });
});

test("something empty is a box without a size where it was begun", () => {
  const { box } = new Shaper({ x: 10, y: 20 }, 5).done();
  expect(box).toEqual({ from: [10, 5, 20], to: [10, 5, 20] });
  expect(minus(box.to, box.from)).toEqual([0, 0, 0]);
});
