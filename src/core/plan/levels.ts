// The levels of each room: its spaces between walls and steps, each with its height. All of it follows from the plan, and no rule asks for it.
import { computed } from "./computed";
import type { FloorStep, Level, Plan } from "./model";
import type { Room } from "./rooms";
import { type Line, directionOfLine, isInRoom, linesOf, partOfCrossing } from "./steps";
import { type Point, add, angleOf, contains, cross, distance, dot, rightOf, scale, signedArea, subtract, surrounds } from "./vector";

/** A space inside a room that no step divides further. */
export interface Space {
  readonly outline: readonly Point[];
  /** What stands or lies inside it: walls that stand free, and steps with what they surround. */
  readonly holes: readonly (readonly Point[])[];
  /** Square millimetres, without its holes. */
  readonly area: number;
  /**
   * Names of the whole faces of walls and the sides of steps around it. A face that is shared with another level isn't among them, because it
   * can't tell the two apart.
   */
  readonly edges: ReadonlySet<string>;
  /** The faces of walls around its whole room, because a step may go through several rooms. */
  readonly around: ReadonlySet<string>;
  readonly inside: Point;
}

interface Divided {
  readonly room: Room;
  readonly spaces: readonly Space[];
  /** The steps near it, to know later whether anything has changed. */
  readonly cutBy: readonly FloorStep[];
}

export interface PlacedLevel extends Space {
  readonly room: Room;
  /** From the main height of the floor. */
  readonly height: number;
  readonly ceiling?: number;
}

const NEAR = 0.05;
/** An attached end reaches this much further, so that it always meets the face of its wall. */
const FURTHER = 1;
/** In square millimetres. Anything smaller is a rounding. */
const SMALLEST = 100;

export const isIn = ({ outline, holes }: Pick<Space, "outline" | "holes">, p: Point): boolean => surrounds(outline, p) && !holes.some((hole) => contains(hole, p));

export const sideOfLine = (step: string, line: number, side: "left" | "right"): string => `${step}:${line} ${side}`;

/** An edge of a wall or a line of a step, with what each of its sides is called. Only whole faces around a room and steps have names. */
interface Edge extends Line {
  readonly right?: string | undefined;
  readonly left?: string;
  /** Which outline of walls it belongs to: the room's own is 0. */
  readonly outline?: number;
}

const known = new WeakMap<object, WeakMap<Plan["steps"], readonly Divided[]>>();

export const spacesIn = (plan: Plan, like?: Plan): readonly Space[] => dividedRooms(plan, like).flatMap(({ spaces }) => spaces);

/**
 * Every room has at least one space. Between walls at a small angle, where they overlap, one is enough. Pass the plan from before a change as `like`: the spaces of a room that is still the same are then the same
 * objects, and aren't worked out again.
 */
function dividedRooms(plan: Plan, like?: Plan): readonly Divided[] {
  const result = computed(plan);
  let bySteps = known.get(result);
  if (!bySteps) known.set(result, (bySteps = new WeakMap()));
  let found = bySteps.get(plan.steps);
  if (!found) {
    const before = new Map((like ? dividedRooms(like) : []).map((divided) => [keyOf(divided.room), divided]));
    const steps = [...plan.steps.values()].map((step) => ({ step, lines: reaching(step), bounds: boundsOf(step.points) }));
    found = result.rooms.map((room) => {
      const bounds = boundsOf(room.outline);
      const near = steps.filter((one) => one.bounds.every(([low, high], i) => high + FURTHER > (bounds[i]?.[0] ?? 0) && low - FURTHER < (bounds[i]?.[1] ?? 0)));
      const cutBy = near.map(({ step }) => step);
      const same = before.get(keyOf(room));
      if (same && isSameList(same.cutBy, cutBy) && isSameRoom(same.room, room)) return { ...same, room };
      return { room, cutBy, spaces: near.length === 0 || room.area < SMALLEST ? [whole(room)] : divide(room, near.flatMap(({ lines }) => lines)) };
    });
    bySteps.set(plan.steps, found);
  }
  return found;
}

const keyOf = ({ faces }: Room): string => faces.map(nameOfFace).join();
const nameOfFace = ({ wall, side, from, to }: Room["faces"][number]): string => [wall, side, from, to].join(" ");
const isSameList = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((item, i) => item === b[i]);
const isSameLine = (a: readonly Point[], b: readonly Point[]) => a.length === b.length && a.every((p, i) => p.x === b[i]?.x && p.y === b[i]?.y);
const isSameRoom = (a: Room, b: Room) => isSameLine(a.outline, b.outline) && a.standing.length === b.standing.length && a.standing.every((outline, i) => isSameLine(outline, b.standing[i] ?? []));

function boundsOf(points: readonly Point[]): readonly (readonly [number, number])[] {
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  return [[Math.min(...xs), Math.max(...xs)], [Math.min(...ys), Math.max(...ys)]];
}

const facesOf = (room: Room): ReadonlySet<string> => new Set(room.faces.map(nameOfFace));

const whole = (room: Room): Space => ({
  outline: room.outline,
  holes: room.standing,
  area: room.area,
  edges: facesOf(room),
  around: facesOf(room),
  get inside() {
    return isInRoom(room, room.labelAt) ? room.labelAt : roomiestPlace({ outline: room.outline, holes: room.standing });
  },
});

function reaching(step: FloorStep): Edge[] {
  const lines = linesOf(step);
  return lines.map((line, i) => {
    const further = scale(directionOfLine(line), FURTHER);
    return {
      start: i === 0 && step.from ? subtract(line.start, further) : line.start,
      end: i === lines.length - 1 && step.to ? add(line.end, further) : line.end,
      right: sideOfLine(step.id, i, "right"),
      left: sideOfLine(step.id, i, "left"),
    };
  });
}

/** A part of an edge, from one point where edges meet to the next, with the space on its right. */
interface Part {
  readonly from: number;
  readonly to: number;
  readonly name: string | undefined;
  readonly angle: number;
  /** Behind the face of a wall, where no level is. */
  readonly isBehind: boolean;
}

function divide(room: Room, lines: readonly Edge[]): Space[] {
  const walls = wallEdges(room);
  const edges = [...walls, ...lines];
  const cuts = cutsOf(edges, walls.length);
  const nodes: Point[] = [];
  const nodeAt = (p: Point) => {
    const found = nodes.findIndex((node) => distance(node, p) < 2 * NEAR);
    return found < 0 ? nodes.push(p) - 1 : found;
  };
  const leaving = new Map<number, Part[]>();
  const taken = new Map<string, number>();
  const link = (from: number, to: number, name: string | undefined, isBehind = false) => {
    const [a, b] = [nodes[from], nodes[to]];
    if (!a || !b) return;
    leaving.set(from, [...(leaving.get(from) ?? []), { from, to, name, angle: angleOf(subtract(b, a)), isBehind }]);
  };
  for (const [i, edge] of edges.entries()) {
    const isWall = i < walls.length;
    const size = distance(edge.start, edge.end);
    const direction = directionOfLine(edge);
    const stops = (cuts[i] ?? []).sort((a, b) => a - b);
    const isCut = stops.some((at) => at > NEAR && at < size - NEAR);
    let last = stops[0] ?? 0;
    for (const at of stops) {
      if (at - last < NEAR) continue;
      const [start, end] = [add(edge.start, scale(direction, last)), add(edge.start, scale(direction, at))];
      last = at;
      // Only what is inside the room counts of a step, which may go on in the next one.
      if (!isWall && !isInRoom(room, scale(add(start, end), 0.5))) continue;
      const [from, to] = [nodeAt(start), nodeAt(end)];
      const pair = `${Math.min(from, to)} ${Math.max(from, to)}`;
      if (from === to) continue;
      const other = taken.get(pair);
      if (other !== undefined) {
        // Two walls that touch, back to back: there is no floor on either side.
        if (isWall && other === to) for (const node of [from, to]) leaving.set(node, (leaving.get(node) ?? []).filter((part) => part.to !== from && part.to !== to));
        continue;
      }
      taken.set(pair, from);
      link(from, to, isWall && isCut ? undefined : edge.right);
      link(to, from, edge.left, isWall);
    }
  }
  return joined(loopsOf(leaving, nodes), facesOf(room));
}

function wallEdges(room: Room): Edge[] {
  const names = room.faces.map((face) => ({ start: face.start, end: face.end, name: nameOfFace(face) }));
  return [room.outline, ...room.standing].flatMap((outline, group) =>
    linesOf({ points: outline, closed: true }).flatMap((line): Edge[] => {
      if (distance(line.start, line.end) <= NEAR) return [];
      const face = group === 0 ? names.find(({ start, end }) => distance(start, line.start) < NEAR && distance(end, line.end) < NEAR) : undefined;
      return [{ ...line, right: face?.name, outline: group }];
    }),
  );
}

/** Where each edge meets others, as distances from its start. Walls don't cross each other's line, but one that isn't attached may touch or enter the face of another. */
function cutsOf(edges: readonly Edge[], walls: number): number[][] {
  const sizes = edges.map(({ start, end }) => distance(start, end));
  const cuts = sizes.map((size) => [0, size]);
  const cut = (i: number, at: number) => cuts[i]?.push(Math.max(0, Math.min(sizes[i] ?? 0, at)));
  /** Ends that lie on another line, where rounding could hide the crossing. */
  const cutAtEnds = (i: number, edge: Edge, other: Edge) => {
    const direction = directionOfLine(edge);
    for (const p of [other.start, other.end]) {
      const from = subtract(p, edge.start);
      const along = dot(from, direction);
      if (along > -NEAR && along < (sizes[i] ?? 0) + NEAR && Math.abs(cross(from, direction)) < NEAR) cut(i, along);
    }
  };
  for (let j = 0; j < edges.length; j++) {
    for (let i = 0; i < j; i++) {
      const [a, b] = [edges[i], edges[j]];
      if (!a || !b || areApart(a, b)) continue;
      cutAtEnds(i, a, b);
      cutAtEnds(j, b, a);
      // Between walls at a sharp angle, an outline can cross itself. It stays one.
      if (j < walls && a.outline === b.outline) continue;
      const [t, u] = [partOfCrossing(a, b), partOfCrossing(b, a)];
      if (t === undefined || u === undefined) continue;
      cut(i, t * (sizes[i] ?? 0));
      cut(j, u * (sizes[j] ?? 0));
    }
  }
  return cuts;
}

const areApart = (a: Line, b: Line): boolean =>
  Math.min(a.start.x, a.end.x) > Math.max(b.start.x, b.end.x) + NEAR ||
  Math.min(b.start.x, b.end.x) > Math.max(a.start.x, a.end.x) + NEAR ||
  Math.min(a.start.y, a.end.y) > Math.max(b.start.y, b.end.y) + NEAR ||
  Math.min(b.start.y, b.end.y) > Math.max(a.start.y, a.end.y) + NEAR;

interface Loop {
  readonly points: readonly Point[];
  readonly names: readonly string[];
  /** Positive around a space, and negative around what stands in one. */
  readonly area: number;
}

/** Follows the edges around every space, keeping the space on the right, as for rooms. */
function loopsOf(leaving: Map<number, Part[]>, nodes: readonly Point[]): Loop[] {
  for (const parts of leaving.values()) parts.sort((a, b) => a.angle - b.angle);
  const loops: Loop[] = [];
  const seen = new Set<Part>();
  for (const first of [...leaving.values()].flat()) {
    const loop: Part[] = [];
    let part: Part | undefined = first;
    while (part && !seen.has(part)) {
      seen.add(part);
      loop.push(part);
      const { from, to }: Part = part;
      const choices: Part[] = leaving.get(to) ?? [];
      part = choices.at(choices.findIndex((choice) => choice.to === from) - 1);
    }
    if (loop.length === 0 || loop.some(({ isBehind }) => isBehind)) continue;
    const points = loop.flatMap(({ from }) => nodes[from] ?? []);
    loops.push({ points, names: loop.flatMap(({ name }) => name ?? []), area: signedArea(points) });
  }
  return loops;
}

function joined(loops: readonly Loop[], faces: ReadonlySet<string>): Space[] {
  const spaces = loops
    .filter(({ area }) => area > SMALLEST)
    .map(({ points, names, area }) => ({ whole: area, space: { outline: points, area, edges: new Set(names), around: faces, holes: [] as (readonly Point[])[] } }));
  for (const loop of loops) {
    if (loop.area > SMALLEST || loop.points.length === 0) continue;
    const [p] = loop.points;
    const around = spaces
      // What has the same edges, seen from the other side, is as large at most.
      .filter(({ space, whole: all }) => p && all + loop.area > SMALLEST && contains(space.outline, p))
      .sort((a, b) => a.whole - b.whole)[0]?.space;
    if (!around) continue;
    for (const name of loop.names) around.edges.add(name);
    // An open step that hangs free has no area, and is no hole.
    if (loop.area < -SMALLEST) around.holes.push(loop.points);
    around.area += loop.area;
  }
  return spaces.map(({ space }) => {
    let inside: Point | undefined;
    return {
      ...space,
      get inside() {
        return (inside ??= roomiestPlace(space));
      },
    };
  });
}

/** A line across a space, and how far up and down the same edges are beside it. */
interface Across {
  readonly y: number;
  readonly depth: number;
}

/**
 * The middle of the widest stretch on a few lines across the space. Where its outline crosses itself, a part of it is inside out and holds
 * nothing (see `surrounds`), so only stretches that are in the space count. What is left of it can be so small that all of those lines miss it.
 */
function roomiestPlace(space: Pick<Space, "outline" | "holes">): Point {
  const { outline, holes } = space;
  const [, [top, bottom] = [0, 0]] = boundsOf(outline);
  const edges = [outline, ...holes].flatMap((points) => linesOf({ points, closed: true }));
  const usual = [0.5, 0.31, 0.69, 0.13, 0.87, 0.03, 0.97].map((part) => ({ y: top + (bottom - top) * part, depth: 1 }));
  return roomiestOn(usual, edges, space) ?? roomiestOn(betweenTurns(edges), edges, space) ?? outline[0] ?? { x: 0, y: 0 };
}

function roomiestOn(lines: readonly Across[], edges: readonly Line[], space: Pick<Space, "outline" | "holes">): Point | undefined {
  let best: Point | undefined;
  let most = 0;
  for (const { y, depth } of lines) {
    const xs = edges
      .filter(({ start, end }) => start.y > y !== end.y > y)
      .map(({ start, end }) => ((start.x - end.x) * (y - end.y)) / (start.y - end.y) + end.x)
      .sort((a, b) => a - b);
    for (const [i, right] of xs.entries()) {
      const left = xs[i - 1] ?? right;
      const middle = { x: (left + right) / 2, y };
      if ((right - left) * depth > most && isIn(space, middle)) [best, most] = [middle, (right - left) * depth];
    }
  }
  return best;
}

/** Halfway between the heights where edges end or cross, so that at least one line goes through every part of a space. */
function betweenTurns(edges: readonly Line[]): Across[] {
  const crossings = edges.flatMap((a, i) =>
    edges.slice(i + 1).flatMap((b) => {
      const part = partOfCrossing(a, b);
      return part === undefined ? [] : [a.start.y + (a.end.y - a.start.y) * part];
    }),
  );
  const turns = [...edges.map(({ start }) => start.y), ...crossings].sort((a, b) => a - b);
  return turns.slice(1).map((y, i) => ({ y: (y + (turns[i] ?? y)) / 2, depth: y - (turns[i] ?? y) }));
}

const placed = new WeakMap<readonly Divided[], { readonly levels: Plan["levels"]; readonly found: readonly PlacedLevel[] }>();

/** Every level of every room, with its height. */
export function levelsIn(plan: Plan): readonly PlacedLevel[] {
  const rooms = dividedRooms(plan);
  const before = placed.get(rooms);
  if (before?.levels === plan.levels) return before.found;
  const found = rooms.flatMap(({ room, spaces }) => spaces.map((space): PlacedLevel => {
    const own = storedIn(plan.levels, space);
    const { outline, holes, area, edges, around } = space;
    return {
      room,
      outline,
      holes,
      area,
      edges,
      around,
      // Not copied: it is only worked out when it is asked for.
      get inside() {
        return space.inside;
      },
      height: own?.height ?? 0,
      ...(own?.ceiling === undefined ? {} : { ceiling: own.ceiling }),
    };
  }));
  placed.set(rooms, { levels: plan.levels, found });
  return found;
}

export const storedIn = (levels: readonly Level[], space: Space): Level | undefined => levels.find((level) => isIn(space, level));

/** The list with another height or ceiling for one space. What is at the main height under the usual ceiling isn't stored. */
export function withHeight(levels: readonly Level[], space: Space, { height, ceiling }: Omit<Level, keyof Point>): readonly Level[] {
  const was = storedIn(levels, space);
  const { x, y } = was ?? space.inside;
  const next: Level[] = height === 0 && ceiling === undefined ? [] : [{ x, y, height, ...(ceiling === undefined ? {} : { ceiling }) }];
  return was ? levels.flatMap((level) => (level === was ? next : [level])) : [...levels, ...next];
}

/** The level around a point, when it is in a room. */
export const levelAt = (plan: Plan, p: Point): PlacedLevel | undefined => levelsIn(plan).find((level) => isIn(level, p));

/** Where a line of a step is asked what is beside it: in its middle, or elsewhere if a wall is there. */
const ALONG = [0.5, 0.25, 0.75, 0.1, 0.9];

/** The levels on both sides of a line, unless it has no room on one of them. */
export function besideLine(plan: Plan, line: Line): { readonly left: PlacedLevel; readonly right: PlacedLevel } | undefined {
  const aside = scale(rightOf(directionOfLine(line)), FURTHER);
  for (const part of ALONG) {
    const p = add(line.start, scale(subtract(line.end, line.start), part));
    const [left, right] = [levelAt(plan, subtract(p, aside)), levelAt(plan, add(p, aside))];
    if (left && right) return { left, right };
  }
  return undefined;
}

/** A part of a line of a step that has the same levels beside it from end to end. */
export interface StepPart extends Line {
  /** The line that it belongs to, from 0. */
  readonly line: number;
  /** Missing where there is no room. */
  readonly left: PlacedLevel | undefined;
  readonly right: PlacedLevel | undefined;
}

/** The lines of a step, cut where walls cross them and where other steps end on them. What is inside a wall is left out. */
export function partsOfStep(plan: Plan, step: FloorStep): readonly StepPart[] {
  const outlines = computed(plan).rooms.flatMap(({ outline, standing }) => [outline, ...standing]);
  const faces = outlines.flatMap((points) => linesOf({ points, closed: true }));
  const ends = [...plan.steps.values()].flatMap(({ from, to, points }) =>
    [{ host: from, at: points[0] }, { host: to, at: points.at(-1) }].flatMap(({ host, at }) => (at && host && "step" in host && host.step === step.id ? [at] : [])),
  );
  return linesOf(step).flatMap((line, i) => {
    const size = distance(line.start, line.end);
    const direction = directionOfLine(line);
    const attached = ends.filter((p) => Math.abs(cross(subtract(p, line.start), direction)) < NEAR).map((p) => dot(subtract(p, line.start), direction) / size);
    const crossed = faces.flatMap((face) => (areApart(line, face) ? [] : (partOfCrossing(line, face) ?? [])));
    const cuts = [0, 1, ...attached, ...crossed].filter((at) => at >= 0 && at <= 1).sort((a, b) => a - b);
    const aside = scale(rightOf(direction), FURTHER);
    return cuts.flatMap((to, k): StepPart[] => {
      const from = cuts[k - 1] ?? to;
      if ((to - from) * size < FURTHER) return [];
      const at = (part: number) => add(line.start, scale(subtract(line.end, line.start), part));
      const middle = at((from + to) / 2);
      const isInWall = [...computed(plan).walls.values()].some(({ points }) => contains(points, middle));
      return isInWall ? [] : [{ start: at(from), end: at(to), line: i, left: levelAt(plan, subtract(middle, aside)), right: levelAt(plan, add(middle, aside)) }];
    });
  });
}

/** From the main height of the floor up to what is above a level. */
export const ceilingAbove = ({ height, ceiling }: Pick<PlacedLevel, "height" | "ceiling">, ofFloor: number): number => (ceiling === undefined ? ofFloor : height + ceiling);

/** The first stored level that would touch the ceiling it follows, open rooms included. */
export const tooHighFor = ({ levels }: Plan, ceiling: number): Level | undefined => levels.find((level) => level.ceiling === undefined && level.height >= ceiling);
