// Standing and walking in the home: where a person can be, and how high their eyes are. See "Inside" in data-model.md of the 3D view, and FR-025 to FR-027
// of its spec.
import { type Opening, type Plan, type Point, add, ceilingAbove, computed, contains, distance, dot, edgesOf, levelAt, roomAround, scale, subtract } from "../../core";
import { placesOn } from "../openings";
import type { Box } from "./shapes";

export interface Inside {
  /** On the plan. */
  readonly at: Point;
  /** As from outside, in degrees. */
  readonly turn: number;
  /** With a minus when looking up. */
  readonly tilt: number;
}

export const INSIDE_LIMITS = { tilt: { min: -75, max: 80 } } as const;
/** Nearly straight ahead. */
const FIRST_TILT = 4;

/** Millimetres. */
const PERSON = 200;
/** What is left on each side in a door that is narrower than a person. */
const SPARE = 20;
/** How far in front of a door that already counts. */
const BEFORE_DOOR = 600;
const EYES = 1_600;
const UNDER_CEILING = 120;
const STEP = 50;
/** How far from the home one can go. */
const AROUND = 4_000;
/** Less than this is a rounding. */
const ROUNDING = 0.01;
/** As a multiple of a step. */
const FURTHEST = 2;
/** Pushed away from one wall, one may be too near to another. */
const PUSHES = 6;

interface Doorway {
  readonly isIn: (at: Point) => boolean;
  /** How wide a person is there, from their middle. */
  readonly reach: number;
}

interface Obstacles {
  readonly solids: readonly (readonly Point[])[];
  readonly doorways: readonly Doorway[];
}

const known = new WeakMap<Plan, Obstacles>();

/** All that stops a person: walls without their doors and plain openings, and the corners between them. */
function obstaclesOf(plan: Plan): Obstacles {
  let found = known.get(plan);
  if (!found) {
    const { walls, joints } = computed(plan);
    const inWall = Map.groupBy([...plan.openings.values()].filter(({ kind }) => kind !== "window"), ({ wall }) => wall);
    const solids = [...walls.values()].flatMap(({ wall, points }) => piecesOf(plan, wall, points, inWall.get(wall) ?? []));
    const filled = [...joints.values()].map(({ points }) => points).filter((points) => points.length > 2);
    found = { solids: [...solids, ...filled], doorways: [...inWall.values()].flat().map((opening) => doorwayOf(plan, opening)) };
    known.set(plan, found);
  }
  return found;
}

/** What is left of a wall beside its doors. */
function piecesOf(plan: Plan, wall: string, points: readonly Point[], openings: readonly Opening[]): (readonly Point[])[] {
  if (openings.length === 0) return [points];
  const { on, direction, across, faces } = placesOn(plan, wall);
  const middle = dot(on(0, (faces.left + faces.right) / 2), across);
  const along = (p: Point) => dot(subtract(p, on(0, 0)), direction);
  const sides = [points.filter((p) => dot(p, across) < middle), points.filter((p) => dot(p, across) >= middle)].map((side) => side.map(along));
  const [from, to] = [sides.map((side) => Math.min(...side)), sides.map((side) => Math.max(...side))];
  const holes = openings.map(edgesOf).toSorted((a, b) => a.from - b.from);
  const starts = [from, ...holes.map((hole) => [hole.to, hole.to])];
  const ends = [...holes.map((hole) => [hole.from, hole.from]), to];
  return starts.flatMap(([a = 0, b = 0], i) => {
    const [c = 0, d = 0] = ends[i] ?? [];
    return c - a > ROUNDING || d - b > ROUNDING ? [[on(a, faces.left), on(Math.max(a, c), faces.left), on(Math.max(b, d), faces.right), on(b, faces.right)]] : [];
  });
}

function doorwayOf(plan: Plan, opening: Opening): Doorway {
  const { on, direction, across, faces } = placesOn(plan, opening.wall);
  const { from, to } = edgesOf(opening);
  return {
    reach: Math.min(PERSON, opening.width / 2 - SPARE),
    isIn: (at) => {
      const by = subtract(at, on(0, 0));
      const [along, sideways] = [dot(by, direction), dot(by, across)];
      return along > from && along < to && sideways > faces.left - BEFORE_DOOR && sideways < faces.right + BEFORE_DOOR;
    },
  };
}

const reachAt = ({ doorways }: Obstacles, at: Point): number => Math.min(PERSON, ...doorways.filter(({ isIn }) => isIn(at)).map(({ reach }) => reach));

/** The nearest place of an outline. */
function nearestOn(points: readonly Point[], at: Point): Point {
  let [best, least]: [Point, number] = [at, Infinity];
  for (const [i, a] of points.entries()) {
    const along = subtract(points[(i + 1) % points.length] ?? a, a);
    const part = Math.max(0, Math.min(1, dot(subtract(at, a), along) / (dot(along, along) || 1)));
    const place = add(a, scale(along, part));
    const away = distance(place, at);
    if (away < least) [best, least] = [place, away];
  }
  return best;
}

/** Whether a person can be there, in a room or outside. */
export function canStand(plan: Plan, at: Point): boolean {
  const obstacles = obstaclesOf(plan);
  const reach = reachAt(obstacles, at);
  return obstacles.solids.every((points) => distance(nearestOn(points, at), at) >= reach - ROUNDING && !contains(points, at));
}

/** In a room, and not too near to a wall. */
export const canEnter = (plan: Plan, at: Point): boolean => roomAround(plan, at) !== undefined && canStand(plan, at);

export const enter = (at: Point, turn: number): Inside => ({ at, turn, tilt: FIRST_TILT });

/** So many millimetres ahead and to the right. One goes along walls and around corners, and through doors. */
export function walk(plan: Plan, home: Box, inside: Inside, { ahead, aside }: { readonly ahead: number; readonly aside: number }): Inside {
  const a = (inside.turn * Math.PI) / 180;
  const by = { x: Math.sin(a) * ahead + Math.cos(a) * aside, y: -Math.cos(a) * ahead + Math.sin(a) * aside };
  const steps = Math.ceil(Math.hypot(by.x, by.y) / STEP);
  let { at } = inside;
  for (let i = 0; i < steps; i++) at = stepTo(plan, home, at, scale(by, 1 / steps));
  return at === inside.at ? inside : { ...inside, at };
}

function stepTo(plan: Plan, { from, to }: Box, at: Point, by: Point): Point {
  const wanted = add(at, by);
  let place = { x: Math.max(from[0] - AROUND, Math.min(to[0] + AROUND, wanted.x)), y: Math.max(from[2] - AROUND, Math.min(to[2] + AROUND, wanted.y)) };
  const obstacles = obstaclesOf(plan);
  for (let i = 0; i < PUSHES && !canStand(plan, place); i++) {
    const reach = reachAt(obstacles, place);
    const [near] = obstacles.solids
      .map((points) => ({ on: nearestOn(points, place), isIn: contains(points, place) }))
      .map((one) => ({ ...one, away: one.isIn ? 0 : distance(one.on, place) }))
      .toSorted((a, b) => a.away - b.away);
    if (!near || near.isIn || near.away < ROUNDING) return at;
    place = add(near.on, scale(subtract(place, near.on), reach / near.away));
  }
  const gone = distance(place, at);
  // Around a corner, a little more than the step itself. Never much more, such as out of a place that has become too narrow.
  return gone > ROUNDING && gone <= FURTHEST * Math.hypot(by.x, by.y) && canStand(plan, place) ? place : at;
}

/** Spread evenly over a circle. */
const AROUND_FEET = Array.from({ length: 48 }, (_, i) => ({ turn: i * 2.4, away: Math.sqrt((i + 0.5) / 48) }));
/** Millimetres. The larger ones are for someone in a door through a thick wall. */
const FEET = [300, 600, 1_200];

/** How high the eyes are, from the main height of the floor. It changes little by little around a step. */
export function eyesAt(plan: Plan, ceiling: number, at: Point): number {
  for (const radius of FEET) {
    const levels = AROUND_FEET.flatMap(({ turn, away }) => levelAt(plan, { x: at.x + radius * away * Math.cos(turn), y: at.y + radius * away * Math.sin(turn) }) ?? []);
    if (levels.length > 0) return levels.reduce((sum, level) => sum + Math.min(level.height + EYES, ceilingAbove(level, ceiling) - UNDER_CEILING), 0) / levels.length;
  }
  return EYES;
}
