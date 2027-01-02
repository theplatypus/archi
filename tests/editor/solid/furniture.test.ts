// Shapes of furniture: each fills its box exactly, whatever its size, and its front can be told from its back. See "Furniture" in contracts/shapes.md.
import { describe, expect, test } from "vitest";
import { LIMITS, PIECE_KINDS, type Piece, type PieceKind, type PieceSize } from "../../../src/core";
import { buildPiece } from "../../../src/editor/solid/furniture";
import { type Place, type Shape, Shaper } from "../../../src/editor/solid/shapes";
import { areaOf, linesOf, looking, placesIn, trianglesOf } from "./reading";

const pieceKinds = Object.keys(PIECE_KINDS) as PieceKind[];
const ROUNDING = 0.02;

function shapeOf(kind: PieceKind, [width, depth]: PieceSize, height: number, more: Partial<Piece> = {}, stands = 0): Shape {
  const piece: Piece = { id: "a", kind, x: 0, y: 0, angle: 0, width, depth, height, aboveFloor: 0, ...more };
  const into = new Shaper(piece);
  buildPiece(into, piece, stands, "usual");
  return into.done();
}

const allPlaces = (shape: Shape): Place[] => [...placesIn(shape.faces, shape.origin), ...placesIn(shape.glass, shape.origin), ...placesIn(shape.lines, shape.origin)];

function expectBox({ box }: Shape, from: Place, to: Place) {
  for (const i of [0, 1, 2] as const) {
    expect(Math.abs(box.from[i] - from[i]), `from ${box.from.join()} instead of ${from.join()}`).toBeLessThan(ROUNDING);
    expect(Math.abs(box.to[i] - to[i]), `to ${box.to.join()} instead of ${to.join()}`).toBeLessThan(ROUNDING);
  }
}

const SMALLEST: readonly [PieceSize, number] = [[LIMITS.piece.min, LIMITS.piece.min], LIMITS.pieceHeight.min];
const MIXED: readonly (readonly [PieceSize, number])[] = [150, 260, 620, 1_500].flatMap((width) => [60, 210, 450, 1_100, 2_500].flatMap((depth) => [160, 320, 900, 2_600].map((height) => [[width, depth], height] as const)));
const LARGEST: readonly [PieceSize, number] = [[LIMITS.piece.max, LIMITS.piece.max], LIMITS.pieceHeight.max];

describe.each(pieceKinds)("%s", (kind) => {
  const { sizes, first, height } = PIECE_KINDS[kind];

  test("fills its width, depth and height exactly, in every size", () => {
    for (const [[width, depth], high] of [...sizes.map((size) => [size, height] as const), SMALLEST, LARGEST, ...MIXED] as readonly (readonly [PieceSize, number])[]) {
      const shape = shapeOf(kind, [width, depth], high);
      expectBox(shape, [-width / 2, 0, -depth / 2], [width / 2, high, depth / 2]);
      for (const place of allPlaces(shape)) expect(place.every(Number.isFinite)).toBe(true);
    }
  });

  test("turned and standing on a level, it is the same shape in another place", () => {
    const usual = allPlaces(shapeOf(kind, first, height));
    const moved = allPlaces(shapeOf(kind, first, height, { x: 4_000, y: 3_000, angle: 90, aboveFloor: 200 }, -150));
    expect(moved).toHaveLength(usual.length);
    for (const [i, [x, up, y]] of usual.entries()) {
      const [mx = 0, mu = 0, my = 0] = moved[i] ?? [];
      // A quarter to the right: its right is now towards the bottom of the plan.
      expect(Math.hypot(mx - (4_000 - y), mu - (up + 50), my - (3_000 + x))).toBeLessThan(ROUNDING);
    }
  });
});

/** Area and height of what is seen straight from one side, by how far in it is. Enough to tell two sides apart. */
function seenFrom(shape: Shape, side: 1 | -1): string {
  const facing = trianglesOf(shape).filter((triangle) => looking(triangle)[2] * side > 1);
  const byDepth = new Map<number, number>();
  for (const triangle of facing) {
    const away = Math.round(shape.box.to[2] - side * triangle[0][2]);
    byDepth.set(away, (byDepth.get(away) ?? 0) + areaOf(triangle));
  }
  return JSON.stringify([...byDepth].map(([away, area]) => [away, Math.round(area)]).toSorted(([a = 0], [b = 0]) => a - b));
}

/** Those that are the same from both sides on the plan too. */
const SAME_BOTH_WAYS: readonly PieceKind[] = ["coffee-table", "table", "bench", "bath", "other"];

test("the front differs from the back, except where nothing tells them apart", () => {
  for (const kind of pieceKinds) {
    const shape = shapeOf(kind, PIECE_KINDS[kind].first, PIECE_KINDS[kind].height);
    const isSame = seenFrom(shape, 1) === seenFrom(shape, -1);
    expect({ kind, isSame }).toEqual({ kind, isSame: SAME_BOTH_WAYS.includes(kind) });
  }
});

test("only plain boxes are plain boxes", () => {
  for (const kind of pieceKinds) {
    const count = trianglesOf(shapeOf(kind, PIECE_KINDS[kind].first, PIECE_KINDS[kind].height)).length;
    if (kind === "other") expect(count).toBe(12);
    else expect(count, kind).toBeGreaterThan(12);
  }
});

test("the smallest piece of each kind is no more than a few blocks", () => {
  for (const kind of pieceKinds) {
    const shape = shapeOf(kind, ...SMALLEST);
    // Nothing thinner than can be seen, and nothing twice in the same place.
    const flat = trianglesOf(shape).map((triangle) => triangle.map((place) => place.map((value) => value.toFixed(1)).join()).toSorted().join(" "));
    expect(new Set(flat).size, kind).toBe(flat.length);
    expect(linesOf(shape).length, kind).toBeLessThan(200);
  }
});

test("a selected or marked piece is in one colour, except what is seen through", () => {
  const coloursOf = (tone: "usual" | "chosen") => {
    const into = new Shaper({ x: 0, y: 0 });
    buildPiece(into, { id: "a", kind: "bookcase", x: 0, y: 0, angle: 0, width: 800, depth: 300, height: 2_000, aboveFloor: 0 }, 0, tone);
    const { colours } = into.done().faces;
    // Light changes how bright a colour is, and not its mixture.
    return new Set(Array.from({ length: colours.length / 3 }, (_, i) => ((colours[i * 3] ?? 0) / (colours[i * 3 + 2] ?? 1)).toFixed(3))).size;
  };
  expect(coloursOf("usual")).toBeGreaterThan(1);
  expect(coloursOf("chosen")).toBe(1);
});
