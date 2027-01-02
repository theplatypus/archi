// Points and directions, in millimetres. y grows downwards, so turning right on screen goes from +x to +y.

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
export const subtract = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Point, k: number): Point => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y;
export const cross = (a: Point, b: Point): number => a.x * b.y - a.y * b.x;
export const length = (a: Point): number => Math.hypot(a.x, a.y);
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export const angleOf = (a: Point): number => Math.atan2(a.y, a.x);

export function unit(a: Point): Point {
  const size = length(a);
  return size > 0 ? scale(a, 1 / size) : { x: 0, y: 0 };
}

/** The direction to the right of `a`, for someone facing along `a` on screen. */
export const rightOf = (a: Point): Point => ({ x: -a.y, y: a.x });

/** Whether two directions, either way round, are within about 10° of each other. */
export const areInLine = (a: Point, b: Point): boolean => Math.abs(cross(a, b)) <= 0.17;

/** Where the line through `p` along `d` meets the line through `q` along `e`, unless they are parallel. */
export function meet(p: Point, d: Point, q: Point, e: Point): Point | undefined {
  const k = cross(d, e);
  return Math.abs(k) < 1e-9 ? undefined : add(p, scale(d, cross(subtract(q, p), e) / k));
}

/** Area of a polygon: positive when its points turn right on screen. */
export function signedArea(points: readonly Point[]): number {
  let sum = 0;
  let previous = points.at(-1);
  for (const point of points) {
    if (previous) sum += cross(previous, point);
    previous = point;
  }
  return sum / 2;
}

export function contains(polygon: readonly Point[], p: Point): boolean {
  let inside = false;
  let a = polygon.at(-1);
  for (const b of polygon) {
    if (a && a.y > p.y !== b.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) inside = !inside;
    a = b;
  }
  return inside;
}

/**
 * Like contains, for the outline of a room. Between walls that meet at a very sharp angle, its sides can cross and turn it inside out, over the
 * room next door. That part holds nothing.
 */
export function surrounds(outline: readonly Point[], p: Point): boolean {
  let turns = 0;
  let a = outline.at(-1);
  for (const b of outline) {
    if (a && a.y > p.y !== b.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) turns += a.y < b.y ? 1 : -1;
    a = b;
  }
  return turns > 0;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const d = subtract(b, a);
  const t = Math.max(0, Math.min(1, dot(subtract(p, a), d) / (dot(d, d) || 1)));
  return distance(p, add(a, scale(d, t)));
}

/** Closer than this to an outline is on it. */
const ON_IT = 0.05;

/**
 * Whether what stands free is inside an outline. It may touch the outline, and a place on it says nothing about the side, so the others decide:
 * most of its points and the middles of its sides.
 */
export function standsIn(outline: readonly Point[], standing: readonly Point[]): boolean {
  const places = standing.flatMap((a, i) => [a, scale(add(a, standing[(i + 1) % standing.length] ?? a), 0.5)]);
  const apart = places.filter((p) => !outline.some((a, i) => distanceToSegment(p, a, outline[(i + 1) % outline.length] ?? a) < ON_IT));
  return apart.filter((p) => contains(outline, p)).length * 2 > apart.length;
}
