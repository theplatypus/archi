// Where a dragged wall or corner, or the end of a new wall, lands. Snapping only chooses a position, so nothing
// about it reaches the plan.
import {
  type Corner,
  type InputOf,
  type Plan,
  type Point,
  add,
  computed,
  cornerOf,
  directionOf,
  distance,
  distanceAlong,
  dot,
  edgesOf,
  endsOf,
  meet,
  nearestPlace,
  otherEnd,
  reach,
  rightOf,
  scale,
  subtract,
  unit,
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
  return landLevel(others, to, within);
}

/** Level with or straight above another corner within reach, or on whole centimetres. */
function landLevel(others: readonly Point[], to: Point, within: number): Landing<Point> {
  const [x, y] = AXES.map(({ axis, across }) =>
    nearest(others.map((other) => ({ value: other[axis], guide: { through: other, direction: across } })), to[axis], within),
  );
  return {
    position: { x: x?.value ?? toStep(to.x), y: y?.value ?? toStep(to.y) },
    guides: [x, y].flatMap((found) => (found ? [found.guide] : [])),
  };
}

/**
 * Where to cut a wall, from its start: its middle within reach, or whole centimetres. Nothing brings the cut into an
 * opening. On an opening, the cut stays under the pointer, where the command refuses it.
 */
export function landCut(plan: Plan, id: string, at: Point, within: number): Landing<number> {
  const wall = wallOf(plan, id);
  const [start, end] = endsOf(plan, wall);
  const along = distanceAlong(plan, wall, at);
  const holes = [...plan.openings.values()].filter((opening) => opening.wall === id).map(edgesOf);
  const holeAt = (place: number) => holes.find(({ from, to }) => place > from && place < to);
  if (holeAt(along)) return { position: along, guides: [] };

  const middle = scale(add(start, end), 0.5);
  const half = distanceAlong(plan, wall, middle);
  const guide = { through: middle, direction: rightOf(directionOf(plan, wall)) };
  const found = nearest(holeAt(half) ? [] : [{ value: half, guide }], along, within);
  if (found) return { position: found.value, guides: [found.guide] };
  const hole = holeAt(toStep(along));
  if (!hole) return { position: toStep(along), guides: [] };
  return { position: along <= hole.from ? hole.from : hole.to, guides: [] };
}

/** The same for a corner attached along a wall, which only slides. */
function landAlong(plan: Plan, host: string, others: readonly Point[], to: Point, within: number): Landing<Point> {
  const wall = wallOf(plan, host);
  const start = cornerOf(plan, wall.start);
  const direction = directionOf(plan, wall);
  const along = distanceAlong(plan, wall, to);
  // Not its ends, where nothing can be attached.
  const isOnWall = ({ value }: Candidate) => value > STEP && value < distance(...endsOf(plan, wall)) - STEP;
  const candidates = AXES.filter(({ axis }) => Math.abs(direction[axis]) > NEARLY_PARALLEL).flatMap(({ axis, across }) =>
    others.map((other) => ({
      value: (other[axis] - start[axis]) / direction[axis],
      guide: { through: other, direction: across },
    })),
  );
  const found = nearest(candidates.filter(isOnWall), along, within);
  return {
    position: add(start, scale(direction, found?.value ?? toStep(along))),
    guides: found ? [found.guide] : [],
  };
}

/**
 * Where the middle of an opening goes, from the start of a wall: the middle of a free space within reach, or whole
 * centimetres from a neighbour. Missing when there is no space on that wall. `itself` is the opening when it is already
 * in the plan.
 */
export function landOpening(plan: Plan, id: string, width: number, wanted: number, within: number, itself?: string): Landing<number> | undefined {
  const place = nearestPlace(plan, id, width, wanted, itself);
  if (!place) return undefined;
  const { at, space } = place;
  const middle = (space.from + space.to) / 2;
  if (Math.abs(wanted - middle) < within) {
    const wall = wallOf(plan, id);
    const direction = directionOf(plan, wall);
    const through = add(cornerOf(plan, wall.start), scale(direction, middle));
    return { position: middle, guides: [{ through, direction: rightOf(direction) }] };
  }
  const first = space.from + width / 2;
  return { position: Math.min(first + toStep(at - first), space.to - width / 2), guides: [] };
}

export interface PlaceByWall {
  readonly wall: string;
  /** From the start of the wall. */
  readonly along: number;
  readonly side: "left" | "right";
  /** How far it is outside the faces of the wall, and past its ends. */
  readonly beside: number;
  readonly past: number;
}

/** Where a point is, seen from a wall. */
export function seenFrom(plan: Plan, id: string, at: Point): PlaceByWall {
  const wall = wallOf(plan, id);
  const [start, end] = endsOf(plan, wall);
  const along = distanceAlong(plan, wall, at);
  const sideways = dot(subtract(at, start), rightOf(directionOf(plan, wall)));
  const { left, right } = reach(wall);
  return {
    wall: id,
    along,
    side: sideways > (right - left) / 2 ? "right" : "left",
    beside: Math.max(0, sideways - right, -left - sideways),
    past: Math.max(0, -along, along - distance(start, end)),
  };
}

/** The wall under a point, thickness included, or the nearest one within reach. */
export function wallNear(plan: Plan, at: Point, within: number): PlaceByWall | undefined {
  let best: PlaceByWall | undefined;
  let least = within;
  for (const id of plan.walls.keys()) {
    const place = seenFrom(plan, id, at);
    const away = Math.max(place.beside, place.past);
    if (away < least) [best, least] = [place, away];
  }
  return best;
}

/** An end of a wall, as add-wall takes it. */
type WallEnd = InputOf<"add-wall">["from"];

export interface Target {
  readonly end: WallEnd;
  readonly at: Point;
}

interface Reach {
  /** Reach of snapping, 0 for none. */
  readonly within: number;
  /** Reach of corners and walls. Joining them isn't snapping, so this also works without it. */
  readonly touching: number;
}

/**
 * Where to put the end of a new wall: a corner, along a wall, or a new point. From its start, `from`, the wall is
 * attracted to right and 45° angles, and then its length to alignments with corners.
 */
export function landEnd(plan: Plan, to: Point, { from, within, touching }: Reach & { readonly from?: Target }): Landing<Target> {
  const { corners, walls } = from ? touchedBy(plan, from.end) : NOTHING;
  const joined = joinUnder(plan, to, touching, { corners, walls });
  if (joined && "corner" in joined) return { position: { end: { corner: joined.corner.id }, at: joined.corner }, guides: [] };

  const others = [...plan.corners.values()].filter((corner) => !corners.has(corner.id));
  const direction = from && within > 0 ? angleTowards(plan, from, to, within) : undefined;
  if (joined) {
    const hit = from && direction && meetHost(plan, joined.wall, from.at, direction, to, touching);
    const { position: at, guides } = hit
      ? { position: hit, guides: [{ through: from.at, direction }] }
      : landAlong(plan, joined.wall, others, to, within);
    return { position: alongWall(plan, joined.wall, at), guides };
  }
  const { position: at, guides } = from && direction ? landOnLine(from.at, direction, others, to, within) : landLevel(others, to, within);
  return { position: { end: { x: at.x, y: at.y }, at }, guides };
}

/** Where a dragged free end lands. It joins the corner or the wall it is dropped on. */
export function landFreeEnd(plan: Plan, id: string, to: Point, { within, touching }: Reach): Landing<Point> & { readonly join?: Join } {
  const [own] = wallsAt(plan, id);
  if (!own) return landCorner(plan, id, to, within);
  const far = touchedBy(plan, { corner: otherEnd(own, id) });
  const mine = [...plan.corners.values()].filter((corner) => corner.attachedTo === own.id).map((corner) => corner.id);
  const corners = new Set([...far.corners, id, ...mine]);
  const joined = joinUnder(plan, to, touching, { corners, walls: new Set([...far.walls, own.id]) });
  if (!joined) return landCorner(plan, id, to, within);
  if ("corner" in joined) return { position: joined.corner, guides: [], join: { corner: joined.corner.id } };
  const others = [...plan.corners.values()].filter((corner) => corner.id !== id && corner.attachedTo !== own.id);
  const { position, guides } = landAlong(plan, joined.wall, others, to, within);
  return { position, guides, join: { wall: joined.wall, distance: distanceAlong(plan, wallOf(plan, joined.wall), position) } };
}

type Join = InputOf<"attach-end">["to"];

/** The end at a point that was calculated rather than aimed at. It joins what is exactly there. */
export function endAt(plan: Plan, at: Point, from: Target): Target {
  const { corners, walls } = touchedBy(plan, from.end);
  const corner = [...plan.corners.values()].find((other) => !corners.has(other.id) && distance(other, at) < EXACTLY);
  if (corner) return { end: { corner: corner.id }, at: corner };
  const host = [...plan.walls.values()].find((wall) => {
    if (walls.has(wall.id)) return false;
    const [start, end] = endsOf(plan, wall);
    const along = distanceAlong(plan, wall, at);
    const off = Math.abs(dot(subtract(at, start), rightOf(directionOf(plan, wall))));
    return off < EXACTLY && along > EXACTLY && along < distance(start, end) - EXACTLY;
  });
  return host ? alongWall(plan, host.id, at) : { end: { x: at.x, y: at.y }, at };
}

/** One millimetre, the precision of a typed length. */
const EXACTLY = 1;

function alongWall(plan: Plan, id: string, at: Point): Target {
  const wall = wallOf(plan, id);
  const along = distanceAlong(plan, wall, at);
  return { end: { wall: id, distance: along }, at: add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), along)) };
}

interface Touched {
  readonly corners: ReadonlySet<string>;
  readonly walls: ReadonlySet<string>;
}

const NOTHING: Touched = { corners: new Set(), walls: new Set() };

/** What meets at one end of a wall. The other end can't join any of it. */
function touchedBy(plan: Plan, end: WallEnd): Touched {
  if ("wall" in end) return { corners: new Set(), walls: new Set([end.wall]) };
  if (!("corner" in end)) return NOTHING;
  const host = cornerOf(plan, end.corner).attachedTo;
  const walls = [...wallsAt(plan, end.corner).map((wall) => wall.id), ...(host === undefined ? [] : [host])];
  return { corners: new Set([end.corner]), walls: new Set(walls) };
}

/** Half of √2, for 45°. */
const DIAGONAL = Math.SQRT1_2;
const ANGLES: readonly Point[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: DIAGONAL, y: DIAGONAL }, { x: DIAGONAL, y: -DIAGONAL }];
/** An angle attracts within about 3°, because a few pixels are hard to see at the end of a long wall. */
const ANGLE_REACH = 0.05;

/** The direction that attracts: right and 45° angles with the screen, and with the walls it starts from. */
function angleTowards(plan: Plan, { end, at }: Target, to: Point, within: number): Point | undefined {
  const by = subtract(to, at);
  const beside = [...touchedBy(plan, end).walls].flatMap((id) => {
    const along = directionOf(plan, wallOf(plan, id));
    const right = rightOf(along);
    return [along, right, unit(add(along, right)), unit(subtract(along, right))];
  });
  let best: Point | undefined;
  let least = Math.max(within, ANGLE_REACH * Math.hypot(by.x, by.y));
  for (const direction of [...ANGLES, ...beside]) {
    const off = Math.abs(dot(by, rightOf(direction)));
    // The first of two equal ones wins, which is the one without rounding.
    if (off < least - 1e-6) [best, least] = [direction, off];
  }
  return best && (dot(by, best) < 0 ? { x: -best.x, y: -best.y } : best);
}

/** Where a line reaches a wall, unless that is far from the pointer or past the ends of the wall. */
function meetHost(plan: Plan, id: string, from: Point, direction: Point, to: Point, touching: number): Point | undefined {
  const host = wallOf(plan, id);
  const [start, end] = endsOf(plan, host);
  const hit = meet(from, direction, start, directionOf(plan, host));
  if (!hit || dot(subtract(hit, from), direction) <= 0) return undefined;
  const along = distanceAlong(plan, host, hit);
  const furthest = 2 * Math.max(touching, ANGLE_REACH * distance(from, to)) + host.thickness;
  return along > STEP && along < distance(start, end) - STEP && distance(hit, to) < furthest ? hit : undefined;
}

/** Along a line from the start: level with a corner within reach, or a whole number of centimetres. */
function landOnLine(from: Point, direction: Point, others: readonly Point[], to: Point, within: number): Landing<Point> {
  const candidates = AXES.filter(({ axis }) => Math.abs(direction[axis]) > NEARLY_PARALLEL).flatMap(({ axis, across }) =>
    others.map((other) => ({ value: (other[axis] - from[axis]) / direction[axis], guide: { through: other, direction: across } })),
  );
  const along = dot(subtract(to, from), direction);
  const found = nearest(candidates.filter(({ value }) => value > STEP), along, within);
  return {
    position: add(from, scale(direction, found?.value ?? toStep(along))),
    guides: [{ through: from, direction }, ...(found ? [found.guide] : [])],
  };
}

/** The corner within reach, or else the wall under a point, thickness included, or the nearest one within reach. */
function joinUnder(plan: Plan, to: Point, touching: number, except: Touched): { readonly corner: Corner } | { readonly wall: string } | undefined {
  const { joints } = computed(plan);
  const away = (corner: Corner) => Math.min(distance(to, corner), distance(to, joints.get(corner.id)?.middle ?? corner));
  const [corner] = [...plan.corners.values()]
    .filter((other) => !except.corners.has(other.id) && away(other) < touching)
    .sort((a, b) => away(a) - away(b));
  if (corner) return { corner };

  let best: string | undefined;
  let least = touching;
  for (const wall of plan.walls.values()) {
    if (except.walls.has(wall.id)) continue;
    const [start, end] = endsOf(plan, wall);
    const along = distanceAlong(plan, wall, to);
    if (along < STEP || along > distance(start, end) - STEP) continue;
    const { left, right } = reach(wall);
    const side = dot(subtract(to, start), rightOf(directionOf(plan, wall)));
    const off = Math.max(0, side - right, -left - side);
    if (off < least) [best, least] = [wall.id, off];
  }
  return best === undefined ? undefined : { wall: best };
}
