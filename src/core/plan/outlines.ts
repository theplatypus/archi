// The real outline of each wall, joined to the walls it meets at both ends.
import { type Plan, type Wall, cornerOf, otherEnd, reach, directionOf, wallOf, wallsAt } from "./model";
import { type Point, add, angleOf, cross, distance, meet, rightOf, scale, subtract, unit } from "./vector";

export interface Outline {
  readonly wall: string;
  readonly points: readonly Point[];
}

export interface Joint {
  readonly corner: string;
  readonly points: readonly Point[];
  /** Middle of the joint, where a handle belongs. */
  readonly middle: Point;
}

export interface Outlines {
  readonly walls: ReadonlyMap<string, Outline>;
  readonly joints: ReadonlyMap<string, Joint>;
}

/** A wall seen from one of its corners. `right` and `left` are how far it reaches on each side. */
export interface Spoke {
  /** Missing for the two directions of the wall that the corner is attached to. */
  readonly wall?: Wall;
  readonly direction: Point;
  readonly right: number;
  readonly left: number;
}

const NEARLY_PARALLEL = 0.03;
const LONGEST_POINT = 6;

/** Walls around a corner, turning right. */
export function spokesAt(plan: Plan, corner: string, walls: readonly Wall[]): Spoke[] {
  const from = cornerOf(plan, corner);
  const spokes: Spoke[] = walls.map((wall) => {
    const { left, right } = reach(wall);
    const leaves = wall.start === corner;
    return {
      wall,
      direction: unit(subtract(cornerOf(plan, otherEnd(wall, corner)), from)),
      right: leaves ? right : left,
      left: leaves ? left : right,
    };
  });
  if (from.attachedTo !== undefined) {
    const direction = directionOf(plan, wallOf(plan, from.attachedTo));
    spokes.push({ direction, right: 0, left: 0 }, { direction: scale(direction, -1), right: 0, left: 0 });
  }
  return spokes.sort((a, b) => angleOf(a.direction) - angleOf(b.direction));
}

/**
 * Where the face of one wall meets the face of the next one around a corner. When they are nearly parallel or the
 * point would be too long, each face stops square at the corner instead.
 */
export function joinFaces(at: Point, d: Point, reachD: number, e: Point, reachE: number): readonly [Point, Point] {
  const p = add(at, scale(rightOf(d), reachD));
  const q = add(at, scale(rightOf(e), reachE));
  if (Math.abs(cross(d, e)) < NEARLY_PARALLEL) return [p, q];
  const joined = meet(p, d, q, e);
  const longest = LONGEST_POINT * Math.max(Math.abs(reachD), Math.abs(reachE), 50);
  return joined && distance(joined, at) < longest ? [joined, joined] : [p, q];
}

export interface Angle {
  /** Direction of the first wall, in radians, turning right from the x axis. */
  readonly start: number;
  /** From the first wall to the second, turning right. Never more than half a turn. */
  readonly sweep: number;
}

/** The angle at a corner where exactly two walls meet. */
export function angleAt(plan: Plan, corner: string): Angle | undefined {
  const [a, b, ...others] = spokesAt(plan, corner, wallsAt(plan, corner)).map((spoke) => angleOf(spoke.direction));
  if (a === undefined || b === undefined || others.length > 0) return undefined;
  return b - a <= Math.PI ? { start: a, sweep: b - a } : { start: b, sweep: 2 * Math.PI - (b - a) };
}

/** The smallest angle at a corner between one of its walls and any other one there, a wall it is attached along included. */
export function angleBeside(plan: Plan, corner: string, wall: string): Angle | undefined {
  const spokes = spokesAt(plan, corner, wallsAt(plan, corner));
  const own = spokes.find((spoke) => spoke.wall?.id === wall);
  if (!own) return undefined;
  const from = angleOf(own.direction);
  let best: Angle | undefined;
  for (const other of spokes) {
    if (other === own) continue;
    const to = angleOf(other.direction);
    const turn = (to - from + 2 * Math.PI) % (2 * Math.PI);
    const angle = turn <= Math.PI ? { start: from, sweep: turn } : { start: to, sweep: 2 * Math.PI - turn };
    if (!best || angle.sweep < best.sweep) best = angle;
  }
  return best;
}

export function wallsByCorner(plan: Plan): Map<string, Wall[]> {
  const found = new Map<string, Wall[]>();
  for (const wall of plan.walls.values()) {
    for (const corner of [wall.start, wall.end]) {
      const walls = found.get(corner);
      if (walls) walls.push(wall);
      else found.set(corner, [wall]);
    }
  }
  return found;
}

export function outlinesOf(plan: Plan): Outlines {
  const joints = new Map<string, Joint>();
  const ends = new Map<string, { right: Point; left: Point }>();
  for (const [corner, walls] of wallsByCorner(plan)) {
    const at = cornerOf(plan, corner);
    const spokes = spokesAt(plan, corner, walls);
    const rights = new Map<Spoke, Point>();
    const lefts = new Map<Spoke, Point>();
    spokes.forEach((spoke, i) => {
      const next = spokes[(i + 1) % spokes.length] ?? spoke;
      const [right, left] =
        spokes.length === 1
          ? [add(at, scale(rightOf(spoke.direction), spoke.right)), add(at, scale(rightOf(spoke.direction), -spoke.left))]
          : joinFaces(at, spoke.direction, spoke.right, next.direction, -next.left);
      rights.set(spoke, right);
      lefts.set(next, left);
    });
    const points: Point[] = [];
    for (const spoke of spokes) {
      if (!spoke.wall) continue;
      const right = rights.get(spoke) ?? at;
      const left = lefts.get(spoke) ?? at;
      ends.set(`${spoke.wall.id} ${corner}`, { right, left });
      points.push(left, right);
    }
    joints.set(corner, { corner, points, middle: scale(points.reduce(add), 1 / points.length) });
  }
  const walls = new Map<string, Outline>();
  for (const { id, start, end } of plan.walls.values()) {
    const a = ends.get(`${id} ${start}`);
    const b = ends.get(`${id} ${end}`);
    if (a && b) walls.set(id, { wall: id, points: [a.left, a.right, b.left, b.right] });
  }
  return { walls, joints };
}
