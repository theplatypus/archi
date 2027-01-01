// Where furniture can be, and what it does when walls change. See data-model.md of furniture.
import { computed, withPieces } from "./computed";
import { PIECE_KINDS } from "./kinds";
import type { Piece, Plan } from "./model";
import { wallsByCorner } from "./outlines";
import type { Room } from "./rooms";
import type { Problem } from "./rules";
import { type Point, add, contains, cross, distance, dot, length, rightOf, scale, subtract, unit } from "./vector";

/** How far a piece may be inside a wall, in millimetres. More than any rounding. */
const TOLERANCE = 0.5;
/** A piece is found a place with the tolerance alone. The plan is then checked with this much more, or a rounding could make the two disagree. */
const ROUNDING = 0.01;
/** The back of a piece this close to a wall touches it. */
const TOUCHING = 1;
/** Places are kept to a millionth of a millimetre, as those of openings. */
const PER_MILLIMETRE = 1e6;
const ALMOST_NOTHING = 1e-6;

export const roundPlace = ({ x, y }: Point): Point => ({ x: Math.round(x * PER_MILLIMETRE) / PER_MILLIMETRE + 0, y: Math.round(y * PER_MILLIMETRE) / PER_MILLIMETRE + 0 });

/** Brings any angle between 0 and 360, without 360. */
export function normalAngle(angle: number): number {
  const turned = ((angle % 360) + 360) % 360;
  return turned >= 360 ? 0 : turned;
}

/** The way from its left side to its right one, and from its back to its front. */
export function directionsOf({ angle }: Pick<Piece, "angle">): { readonly across: Point; readonly front: Point } {
  const turn = (angle * Math.PI) / 180;
  const across = { x: Math.cos(turn), y: Math.sin(turn) };
  return { across, front: rightOf(across) };
}

/** The angle of a piece whose front looks in a direction. */
export const angleFacing = ({ x, y }: Point): number => normalAngle((Math.atan2(-x, y) * 180) / Math.PI);

/** The back on the left, the back on the right, the front on the right and the front on the left. */
export function boxOf(piece: Pick<Piece, "x" | "y" | "angle" | "width" | "depth">): readonly [Point, Point, Point, Point] {
  const { across, front } = directionsOf(piece);
  const [a, b] = [scale(across, piece.width / 2), scale(front, piece.depth / 2)];
  return [subtract(subtract(piece, a), b), subtract(add(piece, a), b), add(add(piece, a), b), add(subtract(piece, a), b)];
}

/** What a piece is called in a sentence. */
export function calledPiece({ kind, name }: Pick<Piece, "kind" | "name">): string {
  if (name !== undefined) return name;
  const { name: usual } = PIECE_KINDS[kind];
  return `the ${/^[A-Z]{2}/.test(usual) ? usual : usual.toLowerCase()}`;
}

/** The same, at the start of a sentence. A name stays as it was written. */
export const startsSentence = (piece: Pick<Piece, "kind" | "name">): string => (piece.name === undefined ? calledPiece(piece).replace(/^t/, "T") : calledPiece(piece));

interface Bounds {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function boundsOf(points: readonly Point[]): Bounds {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y } of points) {
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return { left, right, top, bottom };
}

/** Works something out once for each object. */
function once<Key extends object, Value>(work: (key: Key) => Value): (key: Key) => Value {
  const known = new WeakMap<Key, Value>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = work(key)));
    return value;
  };
}

const shapeOf = once((piece: Piece) => {
  const points = boxOf(piece);
  return { points, bounds: boundsOf(points) };
});

/**
 * The smallest shape without hollows around some points, turning right on screen. Rounded first: points of an upright side
 * that differ by a rounding would come in any order, and its ends could be lost.
 */
function hull(points: readonly Point[]): Point[] {
  const sorted = points.map(roundPlace).sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (some: readonly Point[]) => {
    const kept: Point[] = [];
    for (const point of some) {
      for (;;) {
        const [a, b] = [kept.at(-2), kept.at(-1)];
        if (!a || !b || cross(subtract(b, a), subtract(point, b)) > 0) break;
        kept.pop();
      }
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** Whether a shape turns right at each of its points, as most walls do. Its hull is then the shape itself. */
const isHull = (shape: readonly Point[]) =>
  shape.every((point, i) => {
    const [next, after] = [shape[(i + 1) % shape.length] ?? point, shape[(i + 2) % shape.length] ?? point];
    return (next.x - point.x) * (after.y - next.y) - (next.y - point.y) * (after.x - next.x) > ALMOST_NOTHING;
  });

/** A wall or a joint as it is drawn, without hollows. */
interface Solid {
  readonly wall: string;
  readonly bounds: Bounds;
  /** Only worked out for what is near a piece, because a drag tries many plans. */
  readonly points: readonly Point[];
}

function solid(wall: string, outline: readonly Point[]): Solid {
  let points: readonly Point[] | undefined;
  return {
    wall,
    bounds: boundsOf(outline),
    get points() {
      return (points ??= isHull(outline) ? outline : hull(outline));
    },
  };
}

const known = new WeakMap<object, readonly Solid[]>();

function solidsOf(plan: Plan): readonly Solid[] {
  // Kept with the outlines, which stay the same when only openings or pieces change.
  const { walls, joints } = computed(plan);
  let solids = known.get(walls);
  if (!solids) {
    const byCorner = wallsByCorner(plan);
    solids = [
      ...[...walls.values()].map(({ wall, points }) => solid(wall, points)),
      ...[...joints.values()].flatMap(({ corner, points }) => (points.length > 2 ? [solid(byCorner.get(corner)?.[0]?.id ?? "", points)] : [])),
    ];
    known.set(walls, solids);
  }
  return solids;
}

/** Whether two shapes without hollows overlap by more than the tolerance, whatever the direction. */
export function overlap(a: readonly Point[], b: readonly Point[], tolerance = TOLERANCE): boolean {
  if (a.length < 3 || b.length < 3) return false;
  return [a, b].every((shape) =>
    shape.every((point, i) => {
      const edge = subtract(shape[(i + 1) % shape.length] ?? point, point);
      const size = length(edge);
      if (size < ALMOST_NOTHING) return true;
      const [x, y] = [edge.y / size, -edge.x / size];
      let [least, most, otherLeast, otherMost] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of a) {
        const at = p.x * x + p.y * y;
        if (at < least) least = at;
        if (at > most) most = at;
      }
      for (const p of b) {
        const at = p.x * x + p.y * y;
        if (at < otherLeast) otherLeast = at;
        if (at > otherMost) otherMost = at;
      }
      return Math.min(most, otherMost) - Math.max(least, otherLeast) > tolerance;
    }),
  );
}

const isNear = (a: Bounds, b: Bounds) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > TOLERANCE && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > TOLERANCE;

/** The wall that a piece overlaps, if there is one. */
export function wallUnder(plan: Plan, piece: Piece): string | undefined {
  const { points, bounds } = shapeOf(piece);
  return solidsOf(plan).find((wall) => isNear(bounds, wall.bounds) && overlap(points, wall.points, TOLERANCE + ROUNDING))?.wall;
}

const outlineBounds = once((outline: readonly Point[]) => boundsOf(outline));

/** The room around a point. */
export function roomAround(plan: Plan, { x, y }: Point): Room | undefined {
  return computed(plan).rooms.find(({ outline }) => {
    const { left, right, top, bottom } = outlineBounds(outline);
    return x >= left && x <= right && y >= top && y <= bottom && contains(outline, { x, y });
  });
}

/** An edge of the shape in which the middle of a piece would put it in a wall. */
interface Edge {
  readonly from: Point;
  readonly direction: Point;
  readonly length: number;
  /** Its point that is the nearest to the wanted place, and how far that is. */
  readonly nearest: Point;
  readonly away: number;
}

interface Barred {
  readonly bounds: Bounds;
  readonly edges: readonly Edge[];
}

function barredFor(piece: Piece, wanted: Point, solids: readonly Solid[]): Barred[] {
  const own = boxOf({ ...piece, x: 0, y: 0 });
  const { left, right, top, bottom } = boundsOf(own);
  return solids.map((wall) => {
    const { bounds: around } = wall;
    let edges: readonly Edge[] | undefined;
    return {
      bounds: { left: around.left + left, right: around.right + right, top: around.top + top, bottom: around.bottom + bottom },
      get edges() {
        // Not turned around, because the box is the same from both sides of its middle.
        return (edges ??= edgesOf(hull(wall.points.flatMap((a) => own.map((b) => add(a, b)))), wanted));
      },
    };
  });
}

const edgesOf = (shape: readonly Point[], wanted: Point): Edge[] =>
  shape.map((from, i) => {
    const edge = subtract(shape[(i + 1) % shape.length] ?? from, from);
    const direction = unit(edge);
    const long = length(edge);
    const nearest = add(from, scale(direction, Math.max(0, Math.min(long, dot(subtract(wanted, from), direction)))));
    return { from, direction, length: long, nearest, away: distance(nearest, wanted) };
  });

function isIn({ bounds, edges }: Barred, p: Point): boolean {
  if (p.x <= bounds.left + TOLERANCE || p.x >= bounds.right - TOLERANCE || p.y <= bounds.top + TOLERANCE || p.y >= bounds.bottom - TOLERANCE) return false;
  return edges.length > 2 && edges.every(({ from, direction }) => cross(direction, subtract(p, from)) > TOLERANCE);
}

function crossing(a: Edge, b: Edge): Point | undefined {
  const k = cross(a.direction, b.direction);
  if (Math.abs(k) < ALMOST_NOTHING) return undefined;
  const between = subtract(b.from, a.from);
  const [onA, onB] = [cross(between, b.direction) / k, cross(between, a.direction) / k];
  const isOn = (at: number, edge: Edge) => at >= -ALMOST_NOTHING && at <= edge.length + ALMOST_NOTHING;
  return isOn(onA, a) && isOn(onB, b) ? add(a.from, scale(a.direction, onA)) : undefined;
}

/**
 * The possible place for the middle of a piece that is the closest to the wanted one: that place, the nearest point of an
 * edge, or a point where two edges cross. See research.md of furniture, section 3.
 */
export function nearestPlaceFor(plan: Plan, piece: Piece, wanted: Point, { inRoom = false } = {}): Point | undefined {
  const barred = barredFor(piece, wanted, solidsOf(plan));
  const isPossible = (p: Point) => (!inRoom || roomAround(plan, p) !== undefined) && !barred.some((shape) => isIn(shape, p));
  if (isPossible(wanted)) return { x: wanted.x, y: wanted.y };
  for (const within of SEARCHED) {
    const best = nearestOnEdges(barred.filter(({ bounds }) => awayFrom(bounds, wanted) < within), wanted, within, isPossible);
    if (best) return roundPlace(best);
  }
  return undefined;
}

/** Millimetres around the wanted place. Most places are near, and comparing all edges of a large home takes long. */
const SEARCHED = [500, 2_000, 6_000, Infinity];

const awayFrom = ({ left, right, top, bottom }: Bounds, { x, y }: Point) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));

/** The nearest possible place on these edges that is closer than `within`. */
function nearestOnEdges(barred: readonly Barred[], wanted: Point, within: number, isPossible: (p: Point) => boolean): Point | undefined {
  const edges = barred.flatMap((shape) => shape.edges).sort((a, b) => a.away - b.away);
  let best: Point | undefined;
  let least = within;
  const consider = (p: Point | undefined) => {
    if (!p) return;
    const away = distance(p, wanted);
    if (away < least && isPossible(p)) [best, least] = [p, away];
  };
  for (const [i, edge] of edges.entries()) {
    // All others are further away.
    if (edge.away >= least) break;
    consider(edge.nearest);
    for (let k = 0; k < i; k++) {
      const other = edges[k];
      if (other) consider(crossing(edge, other));
    }
  }
  return best;
}

/** How far the first wall is from a point, straight ahead. Nothing when there is none. */
export function distanceToWall(plan: Plan, from: Point, direction: Point): number | undefined {
  let least = Infinity;
  for (const { points } of solidsOf(plan)) {
    if (points.length < 3) continue;
    for (const [i, a] of points.entries()) {
      const edge = subtract(points[(i + 1) % points.length] ?? a, a);
      const k = cross(direction, edge);
      if (Math.abs(k) < ALMOST_NOTHING) continue;
      const between = subtract(a, from);
      const ahead = cross(between, edge) / k;
      const along = cross(between, direction) / k;
      if (ahead > -TOUCHING && along >= 0 && along <= 1) least = Math.min(least, Math.max(0, ahead));
    }
  }
  return least === Infinity ? undefined : least;
}

/** Whether a wall is right behind the middle of its back. */
export function isAgainstWall(plan: Plan, piece: Piece): boolean {
  const { front } = directionsOf(piece);
  const behind = distanceToWall(plan, subtract(piece, scale(front, piece.depth / 2)), scale(front, -1));
  return behind !== undefined && behind <= TOUCHING;
}

export function pieceProblem(plan: Plan, pieces: Iterable<Piece> = plan.pieces.values()): Problem | undefined {
  for (const piece of pieces) {
    const wall = wallUnder(plan, piece);
    if (wall !== undefined) return { reason: "no-space-piece", piece: piece.id, wall };
  }
  return undefined;
}

/** The pieces that are in a room. Asked for each plan that a drag tries, always about the plan before it. */
const housedIn = once((plan: Plan) => new Set([...plan.pieces.values()].filter((piece) => roomAround(plan, piece)).map(({ id }) => id)));

/**
 * After walls changed, leaves each piece where it is in the home, or moves it to the nearest place when a wall has reached
 * it. One that was in a room has to end up in a room, unless `opensRooms`. One that the command changed itself has to fit
 * where it was put.
 */
export function followPieces(before: Plan, after: Plan, { opensRooms = false } = {}): { readonly plan: Plan } | { readonly problem: Problem } {
  if (after.pieces.size === 0) return { plan: after };
  if (after.walls === before.walls && after.corners === before.corners) {
    if (after.pieces === before.pieces) return { plan: after };
    const problem = pieceProblem(after, [...after.pieces.values()].filter((piece) => before.pieces.get(piece.id) !== piece));
    return problem ? { problem } : { plan: after };
  }
  const moved = new Map<string, Piece>();
  for (const piece of after.pieces.values()) {
    const inRoom = !opensRooms && housedIn(before).has(piece.id);
    if (wallUnder(after, piece) === undefined && (!inRoom || roomAround(after, piece))) continue;
    const place = nearestPlaceFor(after, piece, piece, { inRoom });
    if (!place) return { problem: { reason: "no-space-piece", piece: piece.id } };
    moved.set(piece.id, { ...piece, ...place });
  }
  if (moved.size === 0) return { plan: after };
  // In the same order, so that nothing else looks different.
  return { plan: withPieces(after, new Map([...after.pieces].map(([id, piece]) => [id, moved.get(id) ?? piece]))) };
}
