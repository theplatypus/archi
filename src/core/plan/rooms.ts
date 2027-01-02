// Closed spaces, their areas, and the size of every wall face. All of it follows from the corners and walls.
import { type NamedRoom, type Plan, type Wall, cornerOf, directionOf, distanceAlong, reach } from "./model";
import { joinFaces } from "./outlines";
import {
  type Point,
  add,
  angleOf,
  contains,
  cross,
  distance,
  distanceToSegment,
  dot,
  scale,
  signedArea,
  subtract,
  surrounds,
} from "./vector";

/** One face of a wall, or the part of it between two other walls, as seen from a space. */
export interface Face {
  readonly wall: string;
  /** Side of the wall, facing its end. */
  readonly side: "left" | "right";
  /** Corners at both ends, with the space on the right when going from one to the other. */
  readonly from: string;
  readonly to: string;
  readonly start: Point;
  readonly end: Point;
  readonly direction: Point;
  /** Negative when there is no room left between the neighbouring walls. */
  readonly length: number;
}

export interface Room {
  readonly name?: string;
  readonly outline: readonly Point[];
  readonly faces: readonly Face[];
  /** Outlines of the walls that stand free inside. */
  readonly standing: readonly (readonly Point[])[];
  /** Square millimetres between the inside faces, without the walls that stand free inside. */
  readonly area: number;
  readonly labelAt: Point;
}

export interface Spaces {
  readonly rooms: readonly Room[];
  /** Faces seen from outside, one list per group of connected walls. */
  readonly outside: readonly (readonly Face[])[];
}

export const DEFAULT_ROOM_NAME = "Room";
const SMALLEST_LOOP = 100;

interface Step {
  readonly from: string;
  readonly to: string;
  readonly wall: Wall;
  readonly side: "left" | "right";
  readonly direction: Point;
}

export function spacesOf(plan: Plan): Spaces {
  const rooms: { outline: Point[]; faces: Face[] }[] = [];
  const outside: { outline: Point[]; faces: Face[] }[] = [];
  for (const loop of loopsOf(plan)) {
    const area = signedArea(loop.map((step) => cornerOf(plan, step.from)));
    (area > SMALLEST_LOOP ? rooms : outside).push(facesOf(plan, loop));
  }
  return {
    rooms: rooms.map(({ outline, faces }) => {
      const own = new Set(faces.map((face) => face.wall));
      const standing = outside.filter(
        (group) => group.faces[0] && !group.faces.some((f) => own.has(f.wall)) && contains(outline, group.faces[0].start),
      );
      const area = standing.reduce((left, group) => left - Math.abs(signedArea(group.outline)), signedArea(outline));
      // Only when it is asked for: a drag tries many plans that are never shown, and this takes longer than the rest.
      let label: Point | undefined;
      return {
        ...nameOf(plan.rooms, outline),
        outline,
        faces,
        standing: standing.map((group) => group.outline),
        area,
        get labelAt() {
          return (label ??= labelPoint(outline));
        },
      };
    }),
    outside: outside.map((group) => group.faces),
  };
}

function nameOf(names: readonly NamedRoom[], outline: readonly Point[]): { name?: string } {
  const found = names.find((room) => surrounds(outline, room));
  return found ? { name: found.name } : {};
}

/** Follows the walls around every space, keeping the space on the right. */
function loopsOf(plan: Plan): Step[][] {
  const leaving = new Map<string, Step[]>();
  // The wall's own direction, because two walls may be attached at the same place on both sides of it.
  const link = (from: string, to: string, wall: Wall, side: Step["side"], direction: Point) => {
    const steps = leaving.get(from) ?? [];
    steps.push({ from, to, wall, side, direction });
    leaving.set(from, steps);
  };
  const attached = new Map<string, string[]>();
  for (const corner of plan.corners.values()) {
    if (corner.attachedTo === undefined) continue;
    attached.set(corner.attachedTo, [...(attached.get(corner.attachedTo) ?? []), corner.id]);
  }
  for (const wall of plan.walls.values()) {
    const stops = (attached.get(wall.id) ?? [])
      .map((id) => ({ id, at: distanceAlong(plan, wall, cornerOf(plan, id)) }))
      .sort((a, b) => a.at - b.at)
      .map((stop) => stop.id);
    const direction = directionOf(plan, wall);
    let from = wall.start;
    for (const to of [...stops, wall.end]) {
      link(from, to, wall, "right", direction);
      link(to, from, wall, "left", scale(direction, -1));
      from = to;
    }
  }
  for (const steps of leaving.values()) steps.sort((a, b) => angleOf(a.direction) - angleOf(b.direction));

  const loops: Step[][] = [];
  const seen = new Set<Step>();
  for (const steps of leaving.values()) {
    for (const first of steps) {
      const loop: Step[] = [];
      let step: Step | undefined = first;
      while (step && !seen.has(step)) {
        seen.add(step);
        loop.push(step);
        const { from, to, wall }: Step = step;
        const choices: Step[] = leaving.get(to) ?? [];
        const back = choices.findIndex((choice) => choice.to === from && choice.wall === wall);
        step = choices.at(back - 1);
      }
      if (loop.length > 0) loops.push(loop);
    }
  }
  return loops;
}

/** Joins the steps along one wall face into a single face, and finds where faces meet. */
function facesOf(plan: Plan, loop: readonly Step[]): { outline: Point[]; faces: Face[] } {
  const sameFace = (a: Step | undefined, b: Step | undefined) => a?.wall === b?.wall && a?.side === b?.side;
  const first = Math.max(0, loop.findIndex((step, i) => !sameFace(step, loop.at(i - 1))));
  const parts: { step: Step; to: string }[] = [];
  for (const step of [...loop.slice(first), ...loop.slice(0, first)]) {
    const last = parts.at(-1);
    if (last && sameFace(last.step, step)) last.to = step.to;
    else parts.push({ step, to: step.to });
  }
  const outline: Point[] = [];
  const starts: Point[] = [];
  const ends: Point[] = [];
  parts.forEach(({ step, to }, i) => {
    const nextIndex = (i + 1) % parts.length;
    const next = parts[nextIndex]?.step ?? step;
    const at = cornerOf(plan, to);
    const [end, start] = joinFaces(at, step.direction, reach(step.wall)[step.side], next.direction, reach(next.wall)[next.side]);
    ends[i] = end;
    starts[nextIndex] = start;
    outline.push(end);
    if (distance(end, start) > 0.001) outline.push(start);
  });
  const faces = parts.map(({ step, to }, i): Face => {
    const start = starts[i] ?? cornerOf(plan, step.from);
    const end = ends[i] ?? cornerOf(plan, to);
    const { wall, side, from, direction } = step;
    return { wall: wall.id, side, from, to, start, end, direction, length: dot(subtract(end, start), direction) };
  });
  return { outline, faces };
}

/** The centre of the space when it is comfortably inside, otherwise the roomiest place found. */
function labelPoint(outline: readonly Point[]): Point {
  const space = (p: Point) => {
    if (!surrounds(outline, p)) return -1;
    return Math.min(...outline.map((a, i) => distanceToSegment(p, a, outline[(i + 1) % outline.length] ?? a)));
  };
  const area = signedArea(outline);
  let centre: Point = { x: 0, y: 0 };
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] ?? a;
    centre = add(centre, scale(add(a, b), cross(a, b) / (6 * area)));
  });
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const atCentre = space(centre);
  let best = centre;
  let most = atCentre;
  const steps = 14;
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const p = { x: left + ((right - left) * i) / steps, y: top + ((bottom - top) * j) / steps };
      const found = space(p);
      if (found > most) [best, most] = [p, found];
    }
  }
  return atCentre > most * 0.45 ? centre : best;
}
