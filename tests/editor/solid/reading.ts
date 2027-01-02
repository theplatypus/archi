// Reads shapes back: their triangles and lines in the home, and what a straight line through them meets.
import { expect } from "vitest";
import { type Home, floorOf } from "../../../src/core";
import { type Part, type PartKind, type Scene, type Shown, sceneOf } from "../../../src/editor/solid/scene";
import type { Corners, Place, Shape } from "../../../src/editor/solid/shapes";

export type Triangle = readonly [Place, Place, Place];

export const minus = (a: Place, b: Place): Place => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Place, b: Place): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Place, b: Place): Place => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function placesIn({ places }: Corners, [x, up, y]: Place): Place[] {
  return Array.from({ length: places.length / 3 }, (_, i) => [(places[i * 3] ?? 0) + x, (places[i * 3 + 1] ?? 0) + up, (places[i * 3 + 2] ?? 0) + y]);
}

const grouped = <T>(all: readonly T[], size: number): T[][] => Array.from({ length: all.length / size }, (_, i) => all.slice(i * size, (i + 1) * size));
export const trianglesOf = (shape: Shape, of: "faces" | "glass" = "faces"): Triangle[] => grouped(placesIn(shape[of], shape.origin), 3) as unknown as Triangle[];
export const linesOf = (shape: Shape): (readonly [Place, Place])[] => grouped(placesIn(shape.lines, shape.origin), 2) as unknown as [Place, Place][];

/** Twice the area, in the direction in which a triangle looks. */
export const looking = ([a, b, c]: Triangle): Place => cross(minus(b, a), minus(c, a));
export const areaOf = (triangle: Triangle): number => Math.hypot(...looking(triangle)) / 2;

/** How far along a line from `from` each triangle is met, in lengths of `way`, the nearest first. */
export function hits(triangles: readonly Triangle[], from: Place, way: Place): number[] {
  const found: number[] = [];
  for (const [a, b, c] of triangles) {
    const [e, f] = [minus(b, a), minus(c, a)];
    const p = cross(way, f);
    const k = dot(e, p);
    if (Math.abs(k) < 1e-9) continue;
    const s = minus(from, a);
    const u = dot(s, p) / k;
    const q = cross(s, e);
    const v = dot(way, q) / k;
    if (u >= 0 && v >= 0 && u + v <= 1) found.push(dot(f, q) / k);
  }
  return found.sort((m, n) => m - n);
}

/** What the editor would show of one floor, with nothing selected. */
export function shownOf(home: Home, floor: string = home.ground, more: Partial<Shown> = {}): Shown {
  const { plan, ceiling } = floorOf(home, floor);
  return { home, floor, plan, ceiling, walls: [], ...more };
}

export const partsOf = ({ parts }: Scene, is: PartKind): Part[] => parts.filter((part) => part.is === is);

export function partOf({ parts }: Scene, key: string): Part {
  const part = parts.find((one) => one.key === key);
  if (!part) throw new Error(`There is no part ${key}: ${parts.map((one) => one.key).join(", ")}`);
  return part;
}

export const sceneOfPlan = (home: Home, more: Partial<Shown> = {}): Scene => sceneOf(shownOf(home, home.ground, more));

/** The names of all parts that aren't the same object as before, or are new. */
export const changedIn = (before: Scene, after: Scene): string[] => after.parts.filter((part) => !before.parts.includes(part)).map(({ key }) => key).toSorted();

/** Within a millimetre. */
export const isNear = (a: Place, b: Place) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= 1;

/** A part that is used again has to be what it would be if it were made now. */
export function expectSame(kept: Scene, fresh: Scene) {
  expect(kept.parts.map(({ key }) => key)).toEqual(fresh.parts.map(({ key }) => key));
  expect([kept.box, kept.ground]).toEqual([fresh.box, fresh.ground]);
  for (const [i, part] of kept.parts.entries()) {
    const other = fresh.parts[i];
    if (!other || part === other) continue;
    expect([part.selects, part.walls, part.is]).toEqual([other.selects, other.walls, other.is]);
    for (const of of ["faces", "glass", "lines"] as const) {
      const [a, b] = [placesIn(part[of], part.origin), placesIn(other[of], other.origin)];
      if (a.length !== b.length || !a.every((place, k) => isNear(place, b[k] ?? [NaN, NaN, NaN])) || !part[of].colours.every((value, k) => value === other[of].colours[k])) throw new Error(`${part.key} was kept, but its ${of} changed.`);
    }
  }
}
