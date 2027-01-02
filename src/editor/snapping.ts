// Where a dragged wall or corner, or the end of a new wall, lands. Snapping only chooses a position, so nothing
// about it reaches the plan.
import {
  type Corner,
  type FloorStep,
  type InputOf,
  type Plan,
  type Point,
  type StepHost,
  add,
  computed,
  cornerOf,
  cross,
  directionOf,
  directionOfLine,
  distance,
  distanceAlong,
  distanceToSegment,
  dot,
  edgesOf,
  endsOf,
  linesOf,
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

/** A wall of another floor. It has no id, so nothing can be attached to it: only its place attracts. */
export interface Line {
  readonly through: Point;
  readonly direction: Point;
  /** From the line to each face of the wall. */
  readonly left: number;
  readonly right: number;
}

/** What attracts walls, corners and ends from other floors. */
export interface Places {
  readonly corners: readonly Point[];
  readonly lines: readonly Line[];
}

const NOWHERE: Places = { corners: [], lines: [] };

/** From a corner, or the line of a wall, to both faces of the wall that goes along another one. */
type Faces = Pick<Line, "left" | "right">;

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

/** Nearer by less than this is only rounding. The first one then wins, and those of the shown floor come first. */
const SAME = 1e-6;

function nearest(candidates: readonly Candidate[], to: number, within: number): Candidate | undefined {
  let best: Candidate | undefined;
  let reach = within;
  for (const candidate of candidates) {
    const away = Math.abs(candidate.value - to);
    if (away < reach - SAME) [best, reach] = [candidate, away];
  }
  return best;
}

/** Of two directions, as the sine of the angle between them. */
const ALONG = 5e-4;
const areAlong = (a: Point, b: Point) => Math.abs(cross(a, b)) < ALONG;

/** The same wall seen in the other direction, when it goes that way. */
const facesAlong = (direction: Point, { left, right }: Faces, line: Line): Faces => (dot(direction, line.direction) < 0 ? { left: right, right: left } : { left, right });

/**
 * Where a wall lies above another one: middle on middle, or a face on the same face. `at` and `edge` are from the line to its right: where the
 * wall goes, and what it is then in line with.
 */
const placesAbove = ({ left, right }: Line, own: Faces) => [
  { at: (right - left - own.right + own.left) / 2, edge: (right - left) / 2 },
  { at: own.left - left, edge: -left },
  { at: right - own.right, edge: right },
];

/** Where a line from a point, in a direction, comes above the walls of other floors that it crosses. */
function crossings(lines: readonly Line[], from: Point, direction: Point, ownAt: (line: Line) => Faces): Candidate[] {
  return lines.flatMap((line) => {
    const right = rightOf(line.direction);
    const towards = dot(direction, right);
    if (Math.abs(towards) < NEARLY_PARALLEL) return [];
    const start = dot(subtract(line.through, from), right);
    return placesAbove(line, ownAt(line)).map(({ at, edge }) => ({
      value: (start + at) / towards,
      guide: { through: add(line.through, scale(right, edge)), direction: line.direction },
    }));
  });
}

/** How far to move a wall sideways: in line with another corner within reach, or whole centimetres. */
export function landWall(plan: Plan, id: string, distance: number, within: number, elsewhere: Places = NOWHERE): Landing<number> {
  const wall = wallOf(plan, id);
  const direction = directionOf(plan, wall);
  const right = rightOf(direction);
  const start = cornerOf(plan, wall.start);
  const others = [...plan.corners.values()].filter(
    (corner) => corner.id !== wall.start && corner.id !== wall.end && corner.attachedTo !== id,
  );
  const inLine = (corner: Point) => ({ value: dot(subtract(corner, start), right), guide: { through: corner, direction } });
  const beside = elsewhere.lines.filter((line) => areAlong(line.direction, direction));
  const found = nearest(
    [...others.map(inLine), ...crossings(beside, start, right, (line) => facesAlong(direction, reach(wall), line)), ...elsewhere.corners.map(inLine)],
    distance,
    within,
  );
  return found ? { position: found.value, guides: [found.guide] } : { position: toStep(distance), guides: [] };
}

/** Where to put a corner: level with or straight above another one within reach, or on whole centimetres. */
export function landCorner(plan: Plan, id: string, to: Point, within: number, elsewhere: Places = NOWHERE): Landing<Point> {
  const corner = cornerOf(plan, id);
  const own = new Set(wallsAt(plan, id).map((wall) => wall.id));
  const others = [...plan.corners.values()].filter((other) => other.id !== id && !own.has(other.attachedTo ?? ""));
  const around = { others: [...others, ...elsewhere.corners], lines: elsewhere.lines, ownAt: facesAt(plan, id) };
  if (corner.attachedTo !== undefined) return landAlong(wallEnds(plan, corner.attachedTo), around, to, within);
  return landLevel(around, to, within);
}

/** What attracts a point, and the faces of its wall when it goes along one of these lines. */
interface Around {
  readonly others: readonly Point[];
  readonly lines: readonly Line[];
  readonly ownAt: (line: Line) => Faces;
}

const NO_FACES: Faces = { left: 0, right: 0 };

/** Of the wall at a corner that goes along a line. Without one, only the point itself counts. */
function facesAt(plan: Plan, corner: string): Around["ownAt"] {
  const walls = wallsAt(plan, corner).map((wall) => ({ direction: directionOf(plan, wall), faces: reach(wall) }));
  return (line) => {
    const along = walls.find(({ direction }) => areAlong(direction, line.direction));
    return along ? facesAlong(along.direction, along.faces, line) : NO_FACES;
  };
}

/** Level with or straight above another corner within reach, or on whole centimetres. */
function landLevel({ others, lines, ownAt }: Around, to: Point, within: number): Landing<Point> {
  const [x, y] = AXES.map(({ axis, across }) => {
    const level = others.map((other) => ({ value: other[axis], guide: { through: other, direction: across } }));
    const above = crossings(lines.filter((line) => areAlong(line.direction, across)), { x: 0, y: 0 }, axis === "x" ? { x: 1, y: 0 } : { x: 0, y: 1 }, ownAt);
    return nearest([...level, ...above], to[axis], within);
  });
  // Over a wall at an angle, straight to it.
  if (!x && !y) {
    const angled = lines.filter(({ direction }) => AXES.every(({ across }) => !areAlong(direction, across)));
    const found = angled.flatMap((line) => {
      const right = rightOf(line.direction);
      const near = nearest(crossings([line], to, right, ownAt), 0, within);
      return near ? [{ ...near, right }] : [];
    });
    const [closest] = found.toSorted((a, b) => Math.abs(a.value) - Math.abs(b.value));
    if (closest) return { position: add(to, scale(closest.right, closest.value)), guides: [closest.guide] };
  }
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

/** The line that something is attached along. */
type Ends = readonly [Point, Point];

const wallEnds = (plan: Plan, host: string): Ends => endsOf(plan, wallOf(plan, host));

/** The same for a corner attached along a wall, which only slides. */
function landAlong([start, end]: Ends, { others, lines, ownAt }: Around, to: Point, within: number): Landing<Point> {
  const direction = unit(subtract(end, start));
  const along = dot(subtract(to, start), direction);
  // Not its ends, where nothing can be attached.
  const isOnWall = ({ value }: Candidate) => value > STEP && value < distance(start, end) - STEP;
  const candidates = AXES.filter(({ axis }) => Math.abs(direction[axis]) > NEARLY_PARALLEL).flatMap(({ axis, across }) =>
    others.map((other) => ({
      value: (other[axis] - start[axis]) / direction[axis],
      guide: { through: other, direction: across },
    })),
  );
  const found = nearest([...candidates, ...crossings(lines, start, direction, ownAt)].filter(isOnWall), along, within);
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
  /** What attracts from other floors. */
  readonly elsewhere?: Places | undefined;
}

/**
 * Where to put the end of a new wall: a corner, along a wall, or a new point. From its start, `from`, the wall is
 * attracted to right and 45° angles, and then its length to alignments with corners.
 */
export function landEnd(
  plan: Plan,
  to: Point,
  { from, within, touching, elsewhere = NOWHERE, thickness = 0 }: Reach & { readonly from?: Target; readonly thickness?: number },
): Landing<Target> {
  const { corners, walls } = from ? touchedBy(plan, from.end) : NOTHING;
  const joined = joinUnder(plan, to, touching, { corners, walls });
  if (joined && "corner" in joined) return { position: { end: { corner: joined.corner.id }, at: joined.corner }, guides: [] };

  const others = [...[...plan.corners.values()].filter((corner) => !corners.has(corner.id)), ...elsewhere.corners];
  // The next wall may go along any of these lines.
  const around: Around = { others, lines: elsewhere.lines, ownAt: () => ({ left: thickness / 2, right: thickness / 2 }) };
  const direction = from && within > 0 ? angleTowards(from.at, [...touchedBy(plan, from.end).walls].map((id) => directionOf(plan, wallOf(plan, id))), to, within, elsewhere.lines) : undefined;
  if (joined) {
    const hit = from && direction && meetHost(wallEnds(plan, joined.wall), wallOf(plan, joined.wall).thickness, from.at, direction, to, touching);
    const { position: at, guides } = hit
      ? { position: hit, guides: [{ through: from.at, direction }] }
      : landAlong(wallEnds(plan, joined.wall), around, to, within);
    return { position: alongWall(plan, joined.wall, at), guides };
  }
  const { position: at, guides } = from && direction ? landOnLine(from.at, direction, around, to, within) : landLevel(around, to, within);
  return { position: { end: { x: at.x, y: at.y }, at }, guides };
}

/** Where a dragged free end lands. It joins the corner or the wall it is dropped on. */
export function landFreeEnd(plan: Plan, id: string, to: Point, { within, touching, elsewhere = NOWHERE }: Reach): Landing<Point> & { readonly join?: Join } {
  const [own] = wallsAt(plan, id);
  if (!own) return landCorner(plan, id, to, within, elsewhere);
  const far = touchedBy(plan, { corner: otherEnd(own, id) });
  const mine = [...plan.corners.values()].filter((corner) => corner.attachedTo === own.id).map((corner) => corner.id);
  const corners = new Set([...far.corners, id, ...mine]);
  const joined = joinUnder(plan, to, touching, { corners, walls: new Set([...far.walls, own.id]) });
  if (!joined) return landCorner(plan, id, to, within, elsewhere);
  if ("corner" in joined) return { position: joined.corner, guides: [], join: { corner: joined.corner.id } };
  const others = [...plan.corners.values()].filter((corner) => corner.id !== id && corner.attachedTo !== own.id);
  const around: Around = { others: [...others, ...elsewhere.corners], lines: elsewhere.lines, ownAt: facesAt(plan, id) };
  const { position, guides } = landAlong(wallEnds(plan, joined.wall), around, to, within);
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

/** The direction that attracts: right and 45° angles with the screen, and with the lines that it starts from, or along a wall of another floor that it starts above. */
function angleTowards(at: Point, from: readonly Point[], to: Point, within: number, lines: readonly Line[]): Point | undefined {
  const by = subtract(to, at);
  const above = lines.filter(({ through, direction, left, right }) => {
    const off = dot(subtract(at, through), rightOf(direction));
    return off > -left - EXACTLY && off < right + EXACTLY;
  });
  const beside = from.flatMap((along) => {
    const right = rightOf(along);
    return [along, right, unit(add(along, right)), unit(subtract(along, right))];
  });
  let best: Point | undefined;
  let least = Math.max(within, ANGLE_REACH * Math.hypot(by.x, by.y));
  for (const direction of [...ANGLES, ...beside, ...above.map((line) => line.direction)]) {
    const off = Math.abs(dot(by, rightOf(direction)));
    // The first of two equal ones wins, which is the one without rounding.
    if (off < least - 1e-6) [best, least] = [direction, off];
  }
  return best && (dot(by, best) < 0 ? { x: -best.x, y: -best.y } : best);
}

/** Where a line reaches a wall, unless that is far from the pointer or past the ends of the wall. */
function meetHost([start, end]: Ends, thickness: number, from: Point, direction: Point, to: Point, touching: number): Point | undefined {
  const own = unit(subtract(end, start));
  const hit = meet(from, direction, start, own);
  if (!hit || dot(subtract(hit, from), direction) <= 0) return undefined;
  const along = dot(subtract(hit, start), own);
  const furthest = 2 * Math.max(touching, ANGLE_REACH * distance(from, to)) + thickness;
  return along > STEP && along < distance(start, end) - STEP && distance(hit, to) < furthest ? hit : undefined;
}

/** Along a line from the start: level with a corner within reach, or a whole number of centimetres. */
function landOnLine(from: Point, direction: Point, { others, lines, ownAt }: Around, to: Point, within: number): Landing<Point> {
  const candidates = AXES.filter(({ axis }) => Math.abs(direction[axis]) > NEARLY_PARALLEL).flatMap(({ axis, across }) =>
    others.map((other) => ({ value: (other[axis] - from[axis]) / direction[axis], guide: { through: other, direction: across } })),
  );
  const along = dot(subtract(to, from), direction);
  const found = nearest([...candidates, ...crossings(lines, from, direction, ownAt)].filter(({ value }) => value > STEP), along, within);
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
  const wall = wallUnder(plan, to, touching, except.walls)?.wall;
  return wall === undefined ? undefined : { wall };
}

/** With how far it is outside the faces of the wall. Not at its ends, where nothing can be attached. */
function wallUnder(plan: Plan, to: Point, touching: number, except: ReadonlySet<string> = new Set()): { readonly wall: string; readonly off: number } | undefined {
  let best: string | undefined;
  let least = touching;
  for (const wall of plan.walls.values()) {
    if (except.has(wall.id)) continue;
    const [start, end] = endsOf(plan, wall);
    const along = distanceAlong(plan, wall, to);
    if (along < STEP || along > distance(start, end) - STEP) continue;
    const { left, right } = reach(wall);
    const side = dot(subtract(to, start), rightOf(directionOf(plan, wall)));
    const off = Math.max(0, side - right, -left - side);
    if (off < least) [best, least] = [wall.id, off];
  }
  return best === undefined ? undefined : { wall: best, off: least };
}

/** A place of a step, as add-step and move-step-point take it. */
export type StepPlace = InputOf<"add-step">["points"][number];

export interface StepTarget {
  readonly place: StepPlace;
  readonly at: Point;
}

/** What an end of a step would be attached to, and the line along which it goes there. */
interface Hold {
  readonly host: StepHost;
  readonly ends: Ends;
  readonly thickness: number;
}

/** The wall or the step under a point, or the nearest one within reach. A wall comes first when the point is in it. */
function holdUnder(plan: Plan, to: Point, touching: number, itself?: string): Hold | undefined {
  const wall = wallUnder(plan, to, touching);
  let best: Hold | undefined = wall && { host: { wall: wall.wall }, ends: wallEnds(plan, wall.wall), thickness: wallOf(plan, wall.wall).thickness };
  let least = wall?.off ?? touching;
  for (const step of plan.steps.values()) {
    if (step.id === itself) continue;
    for (const { start, end } of linesOf(step)) {
      const off = distanceToSegment(to, start, end);
      if (off < least) [best, least] = [{ host: { step: step.id }, ends: [start, end], thickness: 0 }, off];
    }
  }
  return best;
}

function placeOn(plan: Plan, { host }: Hold, at: Point): StepTarget {
  return { place: "wall" in host ? { wall: host.wall, distance: distanceAlong(plan, wallOf(plan, host.wall), at) } : { step: host.step, ...pointOf(at) }, at };
}

const pointOf = ({ x, y }: Point): Point => ({ x, y });
const freeAt = (at: Point): StepTarget => ({ place: pointOf(at), at });

export const isAttached = ({ place }: StepTarget): boolean => "wall" in place || "step" in place;

/** Corners and points of steps that attract the points of a step. Other floors don't. */
const aroundStep = (plan: Plan, points: readonly Point[], itself?: string): Around => ({
  others: [...plan.corners.values(), ...[...plan.steps.values()].filter(({ id }) => id !== itself).flatMap((step) => step.points), ...points],
  lines: [],
  ownAt: () => NO_FACES,
});

interface StepReach {
  readonly within: number;
  readonly touching: number;
}

/**
 * Where to put the next point of a step that is being drawn, after the ones that it has: on a wall, on a step, on its own first point when it
 * started away from both, or a new place. It is attracted to angles and alignments as a wall is.
 */
export function landStep(plan: Plan, to: Point, drawn: readonly StepTarget[], { within, touching }: StepReach): Landing<StepTarget> {
  const [first, last] = [drawn[0], drawn.at(-1)];
  if (first && drawn.length > 2 && !isAttached(first) && distance(to, first.at) < touching) return { position: first, guides: [] };
  const hold = holdUnder(plan, to, touching);
  const around = aroundStep(plan, drawn.slice(0, -1).map(({ at }) => at));
  const direction = last && within > 0 ? angleTowards(last.at, startsAlong(plan, drawn), to, within, []) : undefined;
  if (hold) {
    const hit = last && direction && meetHost(hold.ends, hold.thickness, last.at, direction, to, touching);
    const { position, guides } = hit ? { position: hit, guides: [{ through: last.at, direction }] } : landAlong(hold.ends, around, to, within);
    return { position: placeOn(plan, hold, position), guides };
  }
  const { position, guides } = last && direction ? landOnLine(last.at, direction, around, to, within) : landLevel(around, to, within);
  return { position: freeAt(position), guides };
}

/** The direction of what the last point is on, or of the line before it. */
function startsAlong(plan: Plan, drawn: readonly StepTarget[]): readonly Point[] {
  const [before, last] = [drawn.at(-2), drawn.at(-1)];
  if (!last) return [];
  if (before) return [directionOfLine({ start: before.at, end: last.at })];
  const hold = isAttached(last) ? holdUnder(plan, last.at, EXACTLY) : undefined;
  return hold ? [directionOfLine({ start: hold.ends[0], end: hold.ends[1] })] : [];
}

/** The point at a typed length. Inside a wall or on a step, it goes on in its direction up to where it can be attached. */
export function stepPointAt(plan: Plan, from: Point, at: Point, drawn: readonly StepTarget[]): StepTarget {
  const [first] = drawn;
  if (first && drawn.length > 2 && !isAttached(first) && distance(at, first.at) < EXACTLY) return first;
  const hold = holdUnder(plan, at, EXACTLY);
  const hit = hold && meet(from, unit(subtract(at, from)), hold.ends[0], directionOfLine({ start: hold.ends[0], end: hold.ends[1] }));
  const isNear = hit && distance(hit, at) <= hold.thickness + EXACTLY && distanceToSegment(hit, ...hold.ends) < EXACTLY;
  return hold && isNear ? placeOn(plan, hold, hit) : freeAt(at);
}

/** How far to move a line of a step sideways: in line with something within reach, or whole centimetres. */
export function landStepLine(plan: Plan, step: FloorStep, line: number, wanted: number, within: number): Landing<number> {
  const held = linesOf(step)[line];
  if (!held) return { position: 0, guides: [] };
  const direction = directionOfLine(held);
  const own = step.points.filter((p) => p !== held.start && p !== held.end);
  const candidates = aroundStep(plan, own, step.id).others.map((point) => ({
    value: dot(subtract(point, held.start), rightOf(direction)),
    guide: { through: point, direction },
  }));
  const found = nearest(candidates, wanted, within);
  return found ? { position: found.value, guides: [found.guide] } : { position: toStep(wanted), guides: [] };
}

/** Where a dragged point of a step lands. An end goes along the wall or step under it, or else along the one that holds it. */
export function landStepPoint(plan: Plan, step: FloorStep, point: number, to: Point, { within, touching }: StepReach): Landing<StepTarget> {
  const around = aroundStep(plan, step.points.filter((_, i) => i !== point), step.id);
  const isFirst = point === 0;
  const isEnd = !step.closed && (isFirst || point === step.points.length - 1);
  const own = isEnd ? (isFirst ? step.from : step.to) : undefined;
  const hold = isEnd ? holdUnder(plan, to, touching, step.id) : undefined;
  if (hold) {
    const { position, guides } = landAlong(hold.ends, around, to, within);
    return { position: placeOn(plan, hold, position), guides };
  }
  // The command finds the nearest place on the step.
  if (own && "step" in own) return { position: freeAt(to), guides: [] };
  const { position, guides } = own ? landAlong(wallEnds(plan, own.wall), around, to, within) : landLevel(around, to, within);
  return { position: freeAt(position), guides };
}
