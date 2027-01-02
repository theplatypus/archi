// The floors of rooms at the heights of their levels, the sides of steps, and how far walls go down and up beside them. See "Scene" in data-model.md of the 3D view.
import { type PlacedLevel, type Plan, type Point, type StepPart, ceilingAbove, computed, cross, distance, distanceToSegment, dot, levelsIn, partsOfStep, subtract, unit } from "../../core";
import { COLOURS } from "./colours";
import { type Place, type Shaper, fill } from "./shapes";

/** From the main height of the floor. */
export interface Reach {
  readonly low: number;
  readonly high: number;
}

interface Levels {
  readonly all: readonly PlacedLevel[];
  /** By step, without those that have no room on one of their sides. */
  readonly sides: ReadonlyMap<string, readonly Side[]>;
  /** Of the lowest level, and at most 0. */
  readonly lowest: number;
  /** Whether any level isn't at the main height. */
  readonly areUneven: boolean;
}

/** A part of a step with a level on both sides. */
type Side = StepPart & { readonly left: PlacedLevel; readonly right: PlacedLevel };

const NEAR = 1;
const ON_THE_LINE = 0.2;

const known = new WeakMap<readonly PlacedLevel[], Levels>();

/** The same object as long as rooms, steps and heights are the same. */
export function levelsOf(plan: Plan): Levels {
  const all = levelsIn(plan);
  let found = known.get(all);
  if (!found) {
    const hasBoth = (part: StepPart): part is Side => part.left !== undefined && part.right !== undefined;
    found = {
      all,
      sides: new Map([...plan.steps.values()].map((step) => [step.id, partsOfStep(plan, step).filter(hasBoth)])),
      lowest: Math.min(0, ...all.map(({ height }) => height)),
      areUneven: all.some(({ height }) => height !== 0),
    };
    known.set(all, found);
  }
  return found;
}

const sidesOf = (points: readonly Point[]): (readonly [Point, Point])[] => points.map((start, i) => [start, points[(i + 1) % points.length] ?? start]);

/** Around a level and what is cut out of it. */
const edgesAround = ({ outline, holes }: PlacedLevel) => [outline, ...holes].flatMap(sidesOf);

/** Whether two lines lie on each other for more than a rounding. */
function touch([a, b]: readonly [Point, Point], [c, d]: readonly [Point, Point]): boolean {
  const direction = unit(subtract(b, a));
  if (Math.abs(cross(subtract(c, a), direction)) > NEAR || Math.abs(cross(subtract(d, a), direction)) > NEAR) return false;
  const [from, to] = [dot(subtract(c, a), direction), dot(subtract(d, a), direction)];
  return Math.min(Math.max(from, to), distance(a, b)) - Math.max(Math.min(from, to), 0) > NEAR;
}

/** How far each wall goes down and up: to the lowest level and the highest ceiling beside it, or as far as the floor itself. */
export function reachesOf(plan: Plan, ceiling: number): ReadonlyMap<string, Reach> {
  const { all, areUneven } = levelsOf(plan);
  const others = all.filter((level) => level.height < 0 || ceilingAbove(level, ceiling) > ceiling).map((level) => ({ level, edges: edgesAround(level) }));
  return new Map(
    [...computed(plan).walls.values()].map(({ wall, points: [startLeft, startRight, endRight, endLeft] }) => {
      const reach = { low: 0, high: ceiling };
      if ((areUneven || others.length > 0) && startLeft && startRight && endRight && endLeft) {
        const faces = [[startRight, endRight], [endLeft, startLeft]] as const;
        for (const { level, edges } of others) {
          if (!edges.some((edge) => faces.some((face) => touch(face, edge)))) continue;
          reach.low = Math.min(reach.low, level.height);
          reach.high = Math.max(reach.high, ceilingAbove(level, ceiling));
        }
      }
      return [wall, reach];
    }),
  );
}

/** An upright face between two heights. Both of its sides are as bright. */
function upright(into: Shaper, a: Point, b: Point, from: number, to: number, colour: typeof COLOURS.riser | typeof COLOURS.plain): void {
  // Always the same way round, so that the two parts of a straight step don't differ.
  const [start, end] = a.x < b.x || (a.x === b.x && a.y > b.y) ? [a, b] : [b, a];
  into.face([[start.x, from, start.y], [end.x, from, end.y], [end.x, to, end.y], [start.x, to, start.y]], colour);
}

/** The edges of a level that are along walls, and not along a step that divides it from another one. */
export function edgesAtWalls(level: PlacedLevel, { sides }: Pick<Levels, "sides">): (readonly [Point, Point])[] {
  const steps = [...sides.values()].flat();
  return edgesAround(level).filter(([a, b]) => {
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return !steps.some(({ start, end }) => distanceToSegment(middle, start, end) < ON_THE_LINE);
  });
}

/** The floor of one level. Down to the lowest level, its sides can be seen where a wall beside it fades. */
export function buildFloor(into: Shaper, level: PlacedLevel, atWalls: readonly (readonly [Point, Point])[], { lowest, areUneven }: Pick<Levels, "lowest" | "areUneven">, at = 0): void {
  const { outline, holes, height } = level;
  into.level(fill(outline, holes), at + height, "up", COLOURS.floor);
  if (!areUneven) return;
  for (const [a, b] of atWalls) {
    if (distance(a, b) < NEAR) continue;
    if (height > lowest) upright(into, a, b, at + lowest, at + height, COLOURS.riser);
    into.line([a.x, at + height, a.y], [b.x, at + height, b.y], COLOURS.edge);
  }
}

/** The upright sides of a step. There is none where both levels are as high. */
export function buildStep(into: Shaper, sides: readonly Side[], at = 0): void {
  for (const { start, end, left, right } of sides) outlined(into, start, end, at + left.height, at + right.height, COLOURS.riser);
}

/** The same where two ceilings meet above a step. */
export function buildStepAbove(into: Shaper, sides: readonly Side[], ceiling: number): void {
  for (const { start, end, left, right } of sides) outlined(into, start, end, ceilingAbove(left, ceiling), ceilingAbove(right, ceiling), COLOURS.plain);
}

function outlined(into: Shaper, a: Point, b: Point, one: number, other: number, colour: typeof COLOURS.riser | typeof COLOURS.plain): void {
  if (one === other) return;
  const [from, to] = [Math.min(one, other), Math.max(one, other)];
  upright(into, a, b, from, to, colour);
  const corners: Place[] = [[a.x, from, a.y], [b.x, from, b.y], [b.x, to, b.y], [a.x, to, a.y]];
  into.around(corners, COLOURS.edge);
}

/** Seen from below. */
export const buildCeiling = (into: Shaper, level: PlacedLevel, ceiling: number): void => into.level(fill(level.outline, level.holes), ceilingAbove(level, ceiling), "down", COLOURS.ceiling);
