// Where there is space on a wall, and what doors and windows do when walls change. See data-model.md of doors-and-windows.
import { type Computed, computed, withOpenings } from "./computed";
import { type Opening, type Plan, type Side, attachedTo, cornerOf, distanceAlong, endsOf, wallOf } from "./model";
import type { Face } from "./rooms";
import type { Problem } from "./rules";
import { type Point, cross, distance, dot, subtract, unit } from "./vector";

/** A stretch of a wall, in distances from its start corner. */
export interface Space {
  readonly from: number;
  readonly to: number;
}

const TOLERANCE = 0.01;
/** Places are kept to a millionth of a millimetre. Adding and removing the same distance leaves less than that behind. */
const PER_MILLIMETRE = 1e6;
const SAME_DIRECTION = 1e-9;
const SAME_PLACE = 0.001;

export const edgesOf = ({ at, width }: Pick<Opening, "at" | "width">): Space => ({ from: at - width / 2, to: at + width / 2 });

const fits = (inner: Space, outer: Space) => inner.from >= outer.from - TOLERANCE && inner.to <= outer.to + TOLERANCE;

const openingsOn = (plan: Plan, wall: string): Opening[] =>
  [...plan.openings.values()].filter((opening) => opening.wall === wall).sort((a, b) => a.at - b.at);

/** Like what is computed, this only depends on walls and corners. Each try of a drag needs it twice. */
const known = new WeakMap<Computed, { readonly faces: ReadonlyMap<string, readonly Face[]>; readonly parts: Map<string, readonly Space[]> }>();

function partsOf(plan: Plan, wall: string): readonly Space[] {
  const result = computed(plan);
  let kept = known.get(result);
  if (!kept) {
    const faces = new Map<string, Face[]>();
    for (const face of [...result.rooms.map((room) => room.faces), ...result.outside].flat()) {
      const others = faces.get(face.wall);
      if (others) others.push(face);
      else faces.set(face.wall, [face]);
    }
    known.set(result, (kept = { faces, parts: new Map() }));
  }
  let parts = kept.parts.get(wall);
  if (!parts) kept.parts.set(wall, (parts = partsBetween(plan, wall, kept.faces.get(wall) ?? [])));
  return parts;
}

/**
 * Attached walls cut a wall into parts. Each one is free where the faces on both sides of the wall have it in common.
 * Faces can go past a corner where two walls are almost in line. Openings can't.
 */
function partsBetween(plan: Plan, wallId: string, faces: readonly Face[]): Space[] {
  const wall = wallOf(plan, wallId);
  const along = (p: Point) => distanceAlong(plan, wall, p);
  const attached = attachedTo(plan, wallId).sort((a, b) => along(a) - along(b));
  const stops = [cornerOf(plan, wall.start), ...attached, cornerOf(plan, wall.end)];
  const length = distance(...endsOf(plan, wall));
  const order = new Map(stops.map(({ id }, i) => [id, i]));
  return stops.slice(1).map((_, i) => {
    let [from, to] = [0, length];
    for (const face of faces) {
      const [a = 0, b = 0] = [order.get(face.from) ?? 0, order.get(face.to) ?? 0].sort((x, y) => x - y);
      if (i < a || i >= b) continue;
      const ends = [along(face.start), along(face.end)];
      const [first = 0, last = 0] = face.side === "right" ? ends : ends.reverse();
      from = Math.max(from, first);
      to = Math.min(to, last);
    }
    return { from, to };
  });
}

/** What is left between corners, attached walls and openings, in order. `ignored` counts as if it wasn't there. */
export function freeSpaces(plan: Plan, wall: string, ignored?: string): Space[] {
  if (!plan.walls.has(wall)) return [];
  const taken = openingsOn(plan, wall).filter(({ id }) => id !== ignored).map(edgesOf);
  return partsOf(plan, wall).flatMap((free) => {
    const spaces: Space[] = [];
    let { from } = free;
    for (const edges of taken) {
      if (edges.to <= free.from || edges.from >= free.to) continue;
      spaces.push({ from, to: edges.from });
      from = edges.to;
    }
    return [...spaces, { from, to: free.to }].filter((space) => space.to - space.from > TOLERANCE);
  });
}

/** From the neighbour of an opening on one side to its neighbour on the other. */
export function spaceOf(plan: Plan, id: string): Space | undefined {
  const opening = plan.openings.get(id);
  return opening && freeSpaces(plan, opening.wall, id).find((space) => fits(edgesOf(opening), space));
}

/** The possible place that is the closest to the wanted one, and the free space around it. */
export function nearestPlace(plan: Plan, wall: string, width: number, wanted: number, ignored?: string): { readonly at: number; readonly space: Space } | undefined {
  let best: { at: number; space: Space } | undefined;
  for (const space of freeSpaces(plan, wall, ignored)) {
    if (space.to - space.from < width - TOLERANCE) continue;
    const at = Math.max(space.from + width / 2, Math.min(wanted, space.to - width / 2));
    if (!best || Math.abs(at - wanted) < Math.abs(best.at - wanted)) best = { at, space };
  }
  return best;
}

/** The one of these faces that is on a side of a wall, at a distance from its start. */
export function faceAt(plan: Plan, faces: readonly Face[], { wall: id, at }: Pick<Opening, "wall" | "at">, side: Side): Face | undefined {
  const wall = wallOf(plan, id);
  return faces.find((face) => {
    if (face.wall !== id || face.side !== side) return false;
    const [a, b] = [distanceAlong(plan, wall, face.start), distanceAlong(plan, wall, face.end)];
    return at > Math.min(a, b) && at < Math.max(a, b);
  });
}

/** The side of a wall that has a room at this place, when the other one has none. */
export function insideAt(plan: Plan, place: Pick<Opening, "wall" | "at">): Side | undefined {
  const { rooms } = computed(plan);
  const [left, right] = (["left", "right"] as const).map((side) => rooms.some(({ faces }) => faceAt(plan, faces, place, side)));
  if (left === right) return undefined;
  return left ? "left" : "right";
}

export function openingProblem(plan: Plan): Problem | undefined {
  for (const wall of new Set([...plan.openings.values()].map((opening) => opening.wall))) {
    const parts = partsOf(plan, wall);
    let taken = -Infinity;
    for (const opening of openingsOn(plan, wall)) {
      const edges = edgesOf(opening);
      if (edges.from < taken - TOLERANCE || !parts.some((part) => fits(edges, part))) {
        return { reason: `no-space-${opening.kind}`, wall, opening: opening.id };
      }
      taken = Math.max(taken, edges.to);
    }
  }
  return undefined;
}

/**
 * After walls changed, brings each opening back to its place in the home, then pushes it by the least that makes it fit.
 * An opening that the command changed itself has to fit where it was put. Whether everything fits is for the rules to say.
 */
export function followWalls(before: Plan, after: Plan): Plan {
  if (after.openings.size === 0 || (after.walls === before.walls && after.corners === before.corners)) return after;
  const openings = new Map(after.openings);
  const follows = ({ id }: Opening) => before.openings.get(id) === after.openings.get(id);
  for (const wall of new Set([...openings.values()].filter(follows).map((opening) => opening.wall))) {
    const carried = openingsOn(after, wall).filter(follows).map((opening) => ({ ...opening, at: placeAfter(before, after, opening) }));
    for (const { id, at } of pushed(partsOf(after, wall), carried)) {
      const opening = after.openings.get(id);
      if (opening && Math.abs(at - opening.at) > 1 / PER_MILLIMETRE) openings.set(id, { ...opening, at: Math.round(at * PER_MILLIMETRE) / PER_MILLIMETRE });
    }
  }
  return withOpenings(after, openings);
}

function placeAfter(before: Plan, after: Plan, { wall, at }: Opening): number {
  const [start, end] = endsOf(before, wallOf(before, wall));
  const [newStart, newEnd] = endsOf(after, wallOf(after, wall));
  const [was, now] = [unit(subtract(end, start)), unit(subtract(newEnd, newStart))];
  if (Math.abs(cross(was, now)) < SAME_DIRECTION && dot(was, now) > 0) return at - dot(subtract(newStart, start), now);
  const onlyStartMoved = distance(start, newStart) > SAME_PLACE && distance(end, newEnd) <= SAME_PLACE;
  return onlyStartMoved ? distance(newStart, newEnd) - (distance(start, end) - at) : at;
}

/**
 * Each opening belongs to the part where its middle is, so that a partition can go past it. Two parts meet at the middle
 * of what is between them, which isn't at the attached corner when the attached wall is slanted.
 */
function pushed(parts: readonly Space[], openings: readonly Opening[]): Pick<Opening, "id" | "at">[] {
  const partOf = ({ at }: Opening) => {
    const i = parts.findIndex((part, k) => at < (part.to + (parts[k + 1]?.from ?? Infinity)) / 2);
    return i < 0 ? parts.length - 1 : i;
  };
  return parts.flatMap((free, i) => {
    const here = openings.filter((opening) => partOf(opening) === i).sort((a, b) => a.at - b.at);
    let edge = free.from;
    const right = here.map(({ id, at, width }) => {
      const place = Math.max(at, edge + width / 2);
      edge = place + width / 2;
      return { id, width, at: place };
    });
    edge = free.to;
    return right.reverse().map(({ id, at, width }) => {
      const place = Math.min(at, edge - width / 2);
      edge = place - width / 2;
      return { id, at: place };
    });
  });
}
