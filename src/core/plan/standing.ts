// What furniture and openings stand on: the highest level that touches them. See "Computed" in data-model.md of levels.
import { type PlacedLevel, ceilingAbove, isIn, levelsIn } from "./levels";
import { type Opening, type Piece, type Plan, cornerOf, directionOf, reach, wallOf } from "./model";
import { boxOf, overlap, roomAround } from "./pieces";
import { linesOf } from "./steps";
import { type Point, add, rightOf, scale, unit, subtract } from "./vector";

export interface Standing {
  /** From the main height of the floor. 0 outside every room. */
  readonly height: number;
  /** All that touch it. */
  readonly levels: readonly PlacedLevel[];
}

const ON_THE_FLOOR: Standing = { height: 0, levels: [] };
/** An edge has to go this far into something to be under it. */
const INSIDE = 0.5;
/** Where the floor beside an opening begins and ends, from the face of its wall. */
const BESIDE = [1, 6] as const;

const pieces = new WeakMap<Plan, Map<string, Standing>>();
const openings = new WeakMap<Plan, Map<string, Standing>>();

export const underPiece = (plan: Plan, piece: Piece): Standing => (plan.levels.length === 0 ? ON_THE_FLOOR : remembered(pieces, plan, piece, () => on(plan, [boxOf(piece)])));

/** The levels along its width, on both sides of its wall. */
export const besideOpening = (plan: Plan, opening: Pick<Opening, "id" | "wall" | "at" | "width">): Standing =>
  plan.levels.length === 0 ? ON_THE_FLOOR : remembered(openings, plan, opening, () => on(plan, floorBeside(plan, opening)));

/** As people see and type it. Below 0 once a level was raised past its lower edge. */
export const aboveFloorOf = (plan: Plan, opening: Opening): number => opening.bottom - besideOpening(plan, opening).height;

/** Kept for what is on the plan, and not for a place that is only tried. */
function remembered<T extends { readonly id: string }>(known: WeakMap<Plan, Map<string, Standing>>, plan: Plan, of: T, find: () => Standing): Standing {
  if (plan.pieces.get(of.id) !== (of as unknown) && plan.openings.get(of.id) !== (of as unknown)) return find();
  let all = known.get(plan);
  if (!all) known.set(plan, (all = new Map()));
  let found = all.get(of.id);
  if (!found) all.set(of.id, (found = find()));
  return found;
}

function on(plan: Plan, shapes: readonly (readonly Point[])[]): Standing {
  const levels = shapes.flatMap((shape) => levelsUnder(plan, shape));
  return levels.length === 0 ? ON_THE_FLOOR : { height: Math.max(...levels.map(({ height }) => height)), levels };
}

/** The lowest ceiling over what touches these levels, from the main height of the floor. */
export const lowestCeiling = ({ levels }: Standing, ofFloor: number): number => (levels.length === 0 ? ofFloor : Math.min(...levels.map((level) => ceilingAbove(level, ofFloor))));

function levelsUnder(plan: Plan, shape: readonly Point[]): PlacedLevel[] {
  const middle = scale(shape.reduce(add, { x: 0, y: 0 }), 1 / shape.length);
  const room = roomAround(plan, middle);
  if (!room) return [];
  const levels = levelsIn(plan).filter((level) => level.room === room);
  if (levels.length === 1) return levels;
  return levels.filter((level) => isIn(level, middle) || [level.outline, ...level.holes].some((outline) => linesOf({ points: outline, closed: true }).some(({ start, end }) => goesThrough(start, end, shape))));
}

/** Whether an edge is under a shape without hollows, by more than a rounding. It is compared as a strip of 1 mm on each side. */
function goesThrough(start: Point, end: Point, shape: readonly Point[]): boolean {
  const aside = scale(rightOf(unit(subtract(end, start))), 1);
  return overlap([add(start, aside), add(end, aside), subtract(end, aside), subtract(start, aside)], shape, 1 + INSIDE);
}

function floorBeside(plan: Plan, { wall: id, at, width }: Pick<Opening, "wall" | "at" | "width">): readonly (readonly Point[])[] {
  const wall = wallOf(plan, id);
  const direction = directionOf(plan, wall);
  const start = cornerOf(plan, wall.start);
  const { left, right } = reach(wall);
  const place = (along: number, sideways: number) => add(start, add(scale(direction, along), scale(rightOf(direction), sideways)));
  const [near, far] = BESIDE;
  return [
    [right + near, right + far],
    [-left - far, -left - near],
  ].map(([a = 0, b = 0]) => [place(at - width / 2, a), place(at + width / 2, a), place(at + width / 2, b), place(at - width / 2, b)]);
}
