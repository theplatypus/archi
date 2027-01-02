// Is this plan possible, and if not, why? See "Rules for a possible plan" in data-model.md.
import { computed } from "./computed";
import { LIMITS, type Plan, type Wall, cornerOf, directionOf, distanceAlong, endsOf, otherEnd, wallOf } from "./model";
import { openingProblem } from "./openings";
import { pieceProblem } from "./pieces";
import { stepProblem } from "./steps";
import { type Point, cross, distance, dot, length, rightOf, subtract, unit } from "./vector";

export const REASONS = {
  "too-short": "Too short",
  "past-the-end": "Past the end of the wall",
  crossing: "Walls can't cross",
  overlap: "Walls overlap",
  "no-space": "No space left",
  locked: "Locked wall",
  "no-fit": "That length doesn't fit here",
  "no-space-door": "No space for the door",
  "no-space-window": "No space for the window",
  "no-space-plain": "No space for the opening",
  "in-the-way": "There is an opening here",
  "no-space-piece": "No space for the piece",
  "last-floor": "A home needs at least one floor",
  "no-outside-walls": "There are no outside walls to copy",
  "too-many-floors": "A home can have 20 floors at most",
  "steps-cross": "Steps can't cross",
  "step-outside": "A step stays inside a room",
  "step-in-the-way": "There is a step here",
  "reaches-ceiling": "A level would reach the ceiling",
} as const;

export interface Problem {
  readonly reason: keyof typeof REASONS;
  /** Always there, except when a wall leaves no space for a piece, or when it is about steps, levels or the floors. */
  readonly wall?: string;
  /** The opening that is the cause, if one is. */
  readonly opening?: string;
  /** The piece that has no space, if that is the reason. */
  readonly piece?: string;
  /** The step that is the cause, if one is. */
  readonly step?: string;
}

const TOUCHING = 1;
const ON_THE_LINE = 0.05;
const CLOSEST_ANGLE = Math.cos((5 * Math.PI) / 180);

export const problemIn = (plan: Plan): Problem | undefined => wallProblem(plan) ?? stepProblem(plan) ?? pieceProblem(plan);

/** Only about walls and openings. Pieces move aside once these are possible. */
export function wallProblem(plan: Plan): Problem | undefined {
  const walls = [...plan.walls.values()];
  for (const wall of walls) {
    const [start, end] = endsOf(plan, wall);
    if (!(distance(start, end) >= LIMITS.wallLength.min - 1e-6)) return { reason: "too-short", wall: wall.id };
  }
  return attachmentProblem(plan) ?? pairProblem(plan, walls) ?? spaceProblem(plan) ?? openingProblem(plan);
}

function attachmentProblem(plan: Plan): Problem | undefined {
  for (const corner of plan.corners.values()) {
    if (corner.attachedTo === undefined) continue;
    const host = wallOf(plan, corner.attachedTo);
    const [start, end] = endsOf(plan, host);
    const along = distanceAlong(plan, host, corner);
    const off = Math.abs(cross(subtract(corner, start), directionOf(plan, host)));
    if (off > ON_THE_LINE || along < TOUCHING || along > distance(start, end) - TOUCHING) {
      return { reason: "past-the-end", wall: host.id };
    }
  }
  return undefined;
}

function pairProblem(plan: Plan, walls: readonly Wall[]): Problem | undefined {
  const { walls: outlines } = computed(plan);
  const bodies = walls.map((wall) => bodyOf(outlines.get(wall.id)?.points ?? []));
  for (const [i, a] of walls.entries()) {
    for (const [j, b] of walls.entries()) {
      if (j <= i) continue;
      const joined = joinedAt(plan, a, b);
      if (joined !== undefined) {
        if (joined > CLOSEST_ANGLE) return { reason: "overlap", wall: a.id };
        continue;
      }
      const [p, q] = [bodies[i], bodies[j]];
      if (!p || !q || apart(p, q)) continue;
      return { reason: centreLinesCross(plan, a, b) ? "crossing" : "overlap", wall: a.id };
    }
  }
  return undefined;
}

/** For two walls that share a corner or are attached, how close their directions are. 1 means the same direction. */
function joinedAt(plan: Plan, a: Wall, b: Wall): number | undefined {
  const from = (wall: Wall, corner: string) => unit(subtract(cornerOf(plan, otherEnd(wall, corner)), cornerOf(plan, corner)));
  const shared = [a.start, a.end].filter((corner) => corner === b.start || corner === b.end);
  const close = shared.map((corner) => dot(from(a, corner), from(b, corner)));
  for (const [wall, host] of [[a, b], [b, a]] as const) {
    for (const corner of [wall.start, wall.end]) {
      if (cornerOf(plan, corner).attachedTo === host.id) close.push(Math.abs(dot(from(wall, corner), directionOf(plan, host))));
    }
  }
  return close.length > 0 ? Math.max(...close) : undefined;
}

interface Body {
  readonly points: readonly Point[];
  readonly axes: readonly Point[];
  readonly box: readonly [number, number, number, number];
}

function bodyOf(points: readonly Point[]): Body {
  const axes = points.flatMap((p, i) => {
    const edge = subtract(points[(i + 1) % points.length] ?? p, p);
    return length(edge) > 1e-6 ? [rightOf(unit(edge))] : [];
  });
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { points, axes, box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] };
}

/** Whether a line can be drawn between two wall outlines, allowing them to touch. */
function apart(a: Body, b: Body): boolean {
  if (a.box[1] - b.box[0] <= TOUCHING || b.box[1] - a.box[0] <= TOUCHING) return true;
  if (a.box[3] - b.box[2] <= TOUCHING || b.box[3] - a.box[2] <= TOUCHING) return true;
  return [...a.axes, ...b.axes].some((axis) => {
    const p = a.points.map((point) => dot(point, axis));
    const q = b.points.map((point) => dot(point, axis));
    return Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) <= TOUCHING;
  });
}

function centreLinesCross(plan: Plan, a: Wall, b: Wall): boolean {
  const splits = (wall: Wall, other: Wall) => {
    const [start] = endsOf(plan, wall);
    const right = rightOf(directionOf(plan, wall));
    const [p, q] = endsOf(plan, other).map((corner) => dot(subtract(corner, start), right));
    return p !== undefined && q !== undefined && p * q < 0;
  };
  return splits(a, b) && splits(b, a);
}

function spaceProblem(plan: Plan): Problem | undefined {
  const { rooms, outside } = computed(plan);
  for (const faces of [...rooms.map((room) => room.faces), ...outside]) {
    const squeezed = faces.find((face) => face.length < TOUCHING);
    if (squeezed) return { reason: "no-space", wall: squeezed.wall };
  }
  return undefined;
}

/** After a move, a face that looked into a room still has to. Otherwise the room has turned inside out. */
export function turnedOver(before: Plan, after: Plan): Problem | undefined {
  const inside = (plan: Plan) =>
    new Map(computed(plan).rooms.flatMap((room) => room.faces.map((face) => [`${face.wall} ${face.side}`, face.wall])));
  const now = inside(after);
  for (const [face, wall] of inside(before)) {
    if (after.walls.has(wall) && !now.has(face)) return { reason: "no-space", wall };
  }
  return undefined;
}

export function lockBroken(before: Plan, after: Plan): Problem | undefined {
  for (const wall of before.walls.values()) {
    if (!wall.locked) continue;
    const now = after.walls.get(wall.id);
    const moved =
      !now ||
      now.thickness !== wall.thickness ||
      now.reference !== wall.reference ||
      endsOf(before, wall).some((corner, i) => distance(corner, endsOf(after, now)[i] ?? corner) > 0.001);
    if (moved) return { reason: "locked", wall: wall.id };
  }
  return undefined;
}
