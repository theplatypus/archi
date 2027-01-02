// The outside walls of a floor: which ones they are, a copy of them for the next floor, and where they lie compared with those
// of another floor. See "Computed" in data-model.md of several levels. Only used to copy, to draw and to say a distance:
// neither the rules nor a command that changes a plan may ask where floors line up.
import { computed } from "../plan/computed";
import type { Corner, Plan } from "../plan/model";
import type { Face, Spaces } from "../plan/rooms";
import { type Point, contains, dot, rightOf, subtract } from "../plan/vector";

/** Closer than this to the same line, two faces line up. Half of what lengths are typed in. */
const SAME_LINE = 0.5;
/** Shorter than this, a part of a face is only rounding. */
const SHORTEST = 0.5;
/** Of two directions, as the cosine of the angle between them. Lines this close still differ by less than a hair over a whole wall. */
const SAME_DIRECTION = 1 - 1e-7;

const known = new WeakMap<Plan, readonly Face[]>();

/** Faces seen from outside, of walls that have a room on their other side. The outside is on the right of each. */
export function outsideFaces(plan: Plan): readonly Face[] {
  let found = known.get(plan);
  if (!found) known.set(plan, (found = facesOutside(computed(plan))));
  return found;
}

function facesOutside({ rooms, outside }: Spaces): Face[] {
  const inside = new Set(rooms.flatMap(({ faces }) => faces.map(({ wall, side }) => `${wall} ${side}`)));
  const standsInside = (group: readonly Face[]) => {
    const own = new Set(group.map(({ wall }) => wall));
    const [first] = group;
    return first !== undefined && rooms.some(({ outline, faces }) => !faces.some(({ wall }) => own.has(wall)) && contains(outline, first.start));
  };
  return outside.filter((group) => !standsInside(group)).flatMap((group) => group.filter(({ wall, side }) => inside.has(`${wall} ${side === "left" ? "right" : "left"}`)));
}

/** Only the outside walls, whole and unlocked, in the same place. */
export function copyOutside(plan: Plan): Plan {
  const outer = new Set(outsideFaces(plan).map(({ wall }) => wall));
  const walls = new Map([...plan.walls].flatMap(([id, wall]) => (outer.has(id) ? [[id, { ...wall, locked: false }]] : [])));
  const used = new Set([...walls.values()].flatMap(({ start, end }) => [start, end]));
  const corners = new Map<string, Corner>();
  for (const [id, corner] of plan.corners) {
    if (!used.has(id)) continue;
    const isAttached = corner.attachedTo === undefined || outer.has(corner.attachedTo);
    corners.set(id, isAttached ? corner : { id, x: corner.x, y: corner.y });
  }
  return { ...plan, corners, walls, openings: new Map(), pieces: new Map(), rooms: [], steps: new Map(), levels: [] };
}

/** Where a face lies along another one in the same direction, and how far outwards from it. */
interface Beside {
  readonly from: number;
  readonly to: number;
  readonly away: number;
}

function beside(face: Face, other: Face): Beside | undefined {
  if (dot(face.direction, other.direction) < SAME_DIRECTION) return undefined;
  const outwards = rightOf(face.direction);
  const along = (p: Point) => dot(subtract(p, face.start), face.direction);
  const [from, to] = [Math.max(0, along(other.start)), Math.min(face.length, along(other.end))];
  if (to - from <= SHORTEST) return undefined;
  return { from, to, away: dot(subtract(other.start, face.start), outwards) };
}

/** A part of a face, from and to along it. */
export interface Part {
  readonly face: Face;
  readonly from: number;
  readonly to: number;
}

/** The parts of outside faces where another floor has none on the same line. The thickness of the walls doesn't matter. */
export function partsApart(faces: readonly Face[], others: readonly Face[]): Part[] {
  return faces.flatMap((face) => {
    let left: (readonly [number, number])[] = [[0, face.length]];
    for (const other of others) {
      const place = beside(face, other);
      if (!place || Math.abs(place.away) > SAME_LINE) continue;
      left = left
        .flatMap(([from, to]) => [[from, Math.min(to, place.from)], [Math.max(from, place.to), to]] as const)
        .filter(([from, to]) => to - from > SHORTEST);
    }
    return left.map(([from, to]) => ({ face, from, to }));
  });
}

/** How far an outside face is from the nearest one of another floor that is beside it. */
export interface Gap extends Part {
  /** Outwards from the face, or inwards with a minus. */
  readonly away: number;
}

/** Nothing when they line up, or when no face of the other floor is beside this one. */
export function gapTo(face: Face, others: readonly Face[]): Gap | undefined {
  const places = others.flatMap((other) => beside(face, other) ?? []);
  const nearest = places.toSorted((a, b) => Math.abs(a.away) - Math.abs(b.away))[0];
  return nearest && Math.abs(nearest.away) > SAME_LINE ? { face, ...nearest } : undefined;
}
