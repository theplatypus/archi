// Where a dragged wall or corner lands. Snapping only chooses a position, so nothing about it reaches the plan.
import {
  type Corner,
  type Plan,
  type Point,
  add,
  cornerOf,
  directionOf,
  distanceAlong,
  dot,
  endsOf,
  rightOf,
  scale,
  subtract,
  wallOf,
  wallsAt,
} from "../core";

/** A line through the corner that attracts. */
export interface Guide {
  readonly through: Point;
  readonly direction: Point;
}

export interface Landing<Position> {
  readonly position: Position;
  readonly guides: readonly Guide[];
}

/** One centimetre. */
export const STEP = 10;
export const toStep = (value: number): number => Math.round(value / STEP) * STEP;

/** Below this, lines are too close to parallel for a crossing point that means anything. */
const NEARLY_PARALLEL = 0.3;
const AXES = [
  { axis: "x", across: { x: 0, y: 1 } },
  { axis: "y", across: { x: 1, y: 0 } },
] as const;

interface Candidate {
  readonly value: number;
  readonly guide: Guide;
}

function nearest(candidates: readonly Candidate[], to: number, within: number): Candidate | undefined {
  let best: Candidate | undefined;
  let reach = within;
  for (const candidate of candidates) {
    const away = Math.abs(candidate.value - to);
    if (away < reach) [best, reach] = [candidate, away];
  }
  return best;
}

/** How far to move a wall sideways: in line with another corner within reach, or whole centimetres. */
export function landWall(plan: Plan, id: string, distance: number, within: number): Landing<number> {
  const wall = wallOf(plan, id);
  const direction = directionOf(plan, wall);
  const right = rightOf(direction);
  const start = cornerOf(plan, wall.start);
  const others = [...plan.corners.values()].filter(
    (corner) => corner.id !== wall.start && corner.id !== wall.end && corner.attachedTo !== id,
  );
  const found = nearest(
    others.map((corner) => ({ value: dot(subtract(corner, start), right), guide: { through: corner, direction } })),
    distance,
    within,
  );
  return found ? { position: found.value, guides: [found.guide] } : { position: toStep(distance), guides: [] };
}

/** Where to put a corner: level with or straight above another one within reach, or on whole centimetres. */
export function landCorner(plan: Plan, id: string, to: Point, within: number): Landing<Point> {
  const corner = cornerOf(plan, id);
  const own = new Set(wallsAt(plan, id).map((wall) => wall.id));
  const others = [...plan.corners.values()].filter((other) => other.id !== id && !own.has(other.attachedTo ?? ""));
  if (corner.attachedTo !== undefined) return landAlong(plan, corner.attachedTo, others, to, within);
  const [x, y] = AXES.map(({ axis, across }) =>
    nearest(others.map((other) => ({ value: other[axis], guide: { through: other, direction: across } })), to[axis], within),
  );
  return {
    position: { x: x?.value ?? toStep(to.x), y: y?.value ?? toStep(to.y) },
    guides: [x, y].flatMap((found) => (found ? [found.guide] : [])),
  };
}

/** Where to cut a wall, from its start: its middle within reach, or whole centimetres. */
export function landCut(plan: Plan, id: string, at: Point, within: number): Landing<number> {
  const wall = wallOf(plan, id);
  const [start, end] = endsOf(plan, wall);
  const middle = scale(add(start, end), 0.5);
  const guide = { through: middle, direction: rightOf(directionOf(plan, wall)) };
  const along = distanceAlong(plan, wall, at);
  const found = nearest([{ value: distanceAlong(plan, wall, middle), guide }], along, within);
  return found ? { position: found.value, guides: [found.guide] } : { position: toStep(along), guides: [] };
}

/** The same for a corner attached along a wall, which only slides. */
function landAlong(plan: Plan, host: string, others: readonly Corner[], to: Point, within: number): Landing<Point> {
  const wall = wallOf(plan, host);
  const start = cornerOf(plan, wall.start);
  const direction = directionOf(plan, wall);
  const along = distanceAlong(plan, wall, to);
  const candidates = AXES.filter(({ axis }) => Math.abs(direction[axis]) > NEARLY_PARALLEL).flatMap(({ axis, across }) =>
    others.map((other) => ({
      value: (other[axis] - start[axis]) / direction[axis],
      guide: { through: other, direction: across },
    })),
  );
  const found = nearest(candidates, along, within);
  return {
    position: add(start, scale(direction, found?.value ?? toStep(along))),
    guides: found ? [found.guide] : [],
  };
}
