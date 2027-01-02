// Where a piece of furniture lands: its back against a wall, in line with what is beside it, or on whole centimetres. As in
// snapping.ts, this only chooses a place, and nothing about it reaches the plan. See contracts/editor.md of furniture.
import {
  type Piece,
  type Plan,
  type Point,
  add,
  angleFacing,
  boxOf,
  cornerOf,
  cross,
  directionOf,
  directionsOf,
  distance,
  distanceAlong,
  dot,
  endsOf,
  nearestPlaceFor,
  reach,
  rightOf,
  scale,
  subtract,
} from "../core";
import { type Guide, toStep } from "./snapping";

export interface PieceReach {
  /** Millimetres within which its sides are attracted. */
  readonly within: number;
  /** Millimetres from its back within which it turns to a wall. Both are 0 without snapping. */
  readonly turning: number;
}

export interface PiecePlace extends Point {
  readonly angle: number;
}

/** How far past the end of a wall its side still counts. */
const PAST_END = 50;
/** Part of its width: closer than this to the other wall of a corner, a piece goes to that one. */
const PUSHED = 0.3;
/** Neighbours further away than this, across the line that they give, don't attract. */
const NEIGHBOUR = 1_000;
/** Beyond half its longest side and this, the nearest place is too far from the pointer. */
const TOO_FAR = 400;
/** Moved away from a guide by more than this to be possible, a piece isn't on it any more. */
const ON_GUIDE = 1;
const SAME_ANGLE = 0.1;
const NEARLY_SQUARE = 0.999;

/** A side of a wall that a piece could stand against. */
interface Face {
  /** Out of the wall. */
  readonly out: Point;
  readonly angle: number;
  /** From the face to the point, and a point of the face. */
  readonly away: number;
  readonly on: Point;
}

/**
 * Where a piece goes when its middle is wanted at a point: `rest` is its angle away from walls, and that of `piece` the one it
 * has now, which it keeps in a corner. Missing when the nearest place is too far.
 */
export function landPiece(plan: Plan, piece: Piece, wanted: Point, rest: number, { within, turning }: PieceReach): { place: PiecePlace; guides: Guide[] } | undefined {
  const wall = turning > 0 ? wallBehind(plan, piece, wanted, turning) : undefined;
  const turned: Piece = { ...piece, angle: wall?.angle ?? rest };
  let middle = wall ? add(wanted, scale(wall.out, piece.depth / 2 - wall.away)) : wanted;
  const guides: Guide[] = wall ? [{ through: wall.on, direction: rightOf(wall.out) }] : [];

  const { across, front } = directionsOf(turned);
  const [width, depth] = [piece.width / 2, piece.depth / 2];
  const along = { axis: across, half: width, other: front, reaches: depth };
  // Against a wall, only its place along it is left to find.
  for (const { axis, half, other, reaches } of wall ? [along] : [along, { axis: front, half: depth, other: across, reaches: width }]) {
    const [at, off] = [dot(middle, axis), dot(middle, other)];
    const line = nearestLine(linesAcross(plan, piece.id, axis, other, off, reaches), at, half, within);
    middle = add(middle, scale(axis, (line?.middle ?? toStep(at - half) + half) - at));
    if (line) guides.push({ through: add(scale(axis, line.at), scale(other, off)), direction: other });
  }

  const free = nearestPlaceFor(plan, turned, middle);
  if (!free || distance(free, wanted) > Math.max(piece.width, piece.depth) / 2 + TOO_FAR) return undefined;
  const moved = subtract(free, middle);
  return { place: { ...free, angle: turned.angle }, guides: guides.filter(({ direction }) => Math.abs(cross(moved, direction)) <= ON_GUIDE) };
}

function wallBehind(plan: Plan, piece: Piece, wanted: Point, turning: number): Face | undefined {
  const faces: Face[] = [];
  for (const wall of plan.walls.values()) {
    const [start, end] = endsOf(plan, wall);
    const along = distanceAlong(plan, wall, wanted);
    if (along < -PAST_END || along > distance(start, end) + PAST_END) continue;
    const right = rightOf(directionOf(plan, wall));
    const sides = reach(wall);
    for (const [out, thick] of [[right, sides.right], [scale(right, -1), sides.left]] as const) {
      const away = dot(subtract(wanted, start), out) - thick;
      // Over the wall, the side that is the nearest.
      if (away < -wall.thickness / 2 || away > piece.depth / 2 + turning) continue;
      faces.push({ out, away, angle: angleFacing(out), on: add(start, scale(out, thick)) });
    }
  }
  const [nearest] = faces.sort((a, b) => a.away - b.away);
  const own = faces.find(({ angle }) => isSameAngle(angle, piece.angle));
  const isPushed = nearest && own && nearest.away < piece.width * PUSHED && nearest.away < own.away;
  return isPushed ? nearest : (own ?? nearest);
}

const isSameAngle = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180) < SAME_ANGLE;

/** A line that a side can lie on: its place on the axis, and the sides of the line where the piece may be. */
export interface Line {
  readonly at: number;
  readonly sides: readonly (1 | -1)[];
}

/** The faces of walls and the sides of pieces that are square to an axis, and level with the piece on the other one. */
export function linesAcross(plan: Plan, itself: string, axis: Point, other: Point, off: number, reaches: number): Line[] {
  const lines: Line[] = [];
  const isLevel = (places: readonly number[], margin: number) => off + reaches > Math.min(...places) - margin && off - reaches < Math.max(...places) + margin;
  for (const wall of plan.walls.values()) {
    const direction = directionOf(plan, wall);
    if (Math.abs(cross(direction, axis)) < NEARLY_SQUARE) continue;
    if (!isLevel(endsOf(plan, wall).map((end) => dot(end, other)), PAST_END)) continue;
    const at = dot(cornerOf(plan, wall.start), axis);
    const { left, right } = reach(wall);
    const isAhead = dot(rightOf(direction), axis) > 0;
    lines.push({ at: at + (isAhead ? right : left), sides: [1] }, { at: at - (isAhead ? left : right), sides: [-1] });
  }
  for (const piece of plan.pieces.values()) {
    if (piece.id === itself) continue;
    const { across, front } = directionsOf(piece);
    if (Math.max(Math.abs(dot(across, axis)), Math.abs(dot(front, axis))) < NEARLY_SQUARE) continue;
    const box = boxOf(piece);
    if (!isLevel(box.map((corner) => dot(corner, other)), NEIGHBOUR)) continue;
    const places = box.map((corner) => dot(corner, axis));
    lines.push({ at: Math.min(...places), sides: [1, -1] }, { at: Math.max(...places), sides: [1, -1] });
  }
  return lines;
}

function nearestLine(lines: readonly Line[], wanted: number, half: number, within: number): { readonly at: number; readonly middle: number } | undefined {
  let best: { at: number; middle: number } | undefined;
  let least = within;
  for (const place of placesAt(lines, half)) {
    const away = Math.abs(place.middle - wanted);
    if (away < least) [best, least] = [place, away];
  }
  return best;
}

/** Where the middle of a piece has to be for one of its sides to lie on each line. */
export const placesAt = (lines: readonly Line[], half: number): { readonly at: number; readonly middle: number }[] =>
  lines.flatMap(({ at, sides }) => sides.map((side) => ({ at, middle: at + side * half })));
