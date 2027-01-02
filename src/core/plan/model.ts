// The plan: a graph of corners and straight walls. See data-model.md. A plan is never changed in place.
import type { PieceKind } from "./kinds";
import { type Point, dot, rightOf, scale, subtract, unit } from "./vector";

export type WallKind = "wall" | "partition";
/** The part of the wall that lies on the line from start to end, seen when facing the end. */
export type Reference = "left" | "right" | "middle";
export type Shape = "rectangle" | "l-shape" | "blank";

export interface Corner extends Point {
  readonly id: string;
  /** The wall this corner is attached along. That wall stays whole. */
  readonly attachedTo?: string;
}

export interface Wall {
  readonly id: string;
  readonly start: string;
  readonly end: string;
  readonly kind: WallKind;
  readonly thickness: number;
  readonly reference: Reference;
  readonly locked: boolean;
}

export type DoorType = "single" | "double" | "sliding";
export type WindowType = DoorType | "tilting" | "fixed";
/** A side of a wall, seen when facing its end. */
export type Side = "left" | "right";

interface OpeningBase {
  readonly id: string;
  readonly wall: string;
  /** From the start corner of the wall to the middle of the opening. */
  readonly at: number;
  readonly width: number;
  readonly height: number;
  /** Its lower edge, from the main height of the floor. Only asking for another height changes it: a level that goes up or down doesn't. */
  readonly bottom: number;
}

export interface Door extends OpeningBase {
  readonly kind: "door";
  readonly type: DoorType;
  /** An end of the wall. A sliding door slides towards it, and a double door only keeps it for later. */
  readonly hinges: "start" | "end";
  readonly opensTo: Side;
}

export interface Window extends OpeningBase {
  readonly kind: "window";
  /** What its type doesn't use among the fields below is kept for later. See `waysOf`. */
  readonly type: WindowType;
  /** An end of the wall. A sliding window slides towards it. */
  readonly hinges: "start" | "end";
  readonly opensTo: Side;
  /** Whether its leaves tilt too. */
  readonly alsoTilts: boolean;
}

export interface PlainOpening extends OpeningBase {
  readonly kind: "plain";
}

export type Opening = Door | Window | PlainOpening;

/** What can be chosen about the way an opening opens, besides its type. */
export interface Ways {
  readonly hinges: boolean;
  readonly opensTo: boolean;
  readonly alsoTilts: boolean;
}

export function waysOf(opening: Opening): Ways {
  const type = opening.kind === "plain" ? "fixed" : opening.type;
  return {
    hinges: type === "single" || type === "sliding",
    opensTo: type !== "fixed",
    alsoTilts: opening.kind === "window" && (type === "single" || type === "double"),
  };
}

/** A piece of furniture. It belongs to no wall and to no room. Its x and y are those of its middle. */
export interface Piece extends Point {
  readonly id: string;
  readonly kind: PieceKind;
  readonly name?: string;
  /** In degrees, from 0 up to 360. At 0 its back is towards the top of the plan. It grows when the piece turns to the right. */
  readonly angle: number;
  readonly width: number;
  /** From back to front. */
  readonly depth: number;
  readonly height: number;
  /** From the floor to its underside. */
  readonly aboveFloor: number;
}

export interface NamedRoom extends Point {
  readonly name: string;
}

/** What an end of a step is attached to. */
export type StepHost = { readonly wall: string } | { readonly step: string };

/** A line where two levels meet, as a chain of points. Not a wall, and not a step in the history. */
export interface FloorStep {
  readonly id: string;
  readonly points: readonly Point[];
  /** Whether its last point is joined to the first one. It then has no ends. */
  readonly closed: boolean;
  /** Missing for a free end. */
  readonly from?: StepHost;
  readonly to?: StepHost;
}

/** A part of a room with a height or a ceiling of its own. Its x and y are those of a point inside it. */
export interface Level extends Point {
  /** From the main height of the floor. */
  readonly height: number;
  /** From the level up. Missing when it follows the ceiling of the floor. */
  readonly ceiling?: number;
}

export interface Plan {
  readonly corners: ReadonlyMap<string, Corner>;
  readonly walls: ReadonlyMap<string, Wall>;
  readonly openings: ReadonlyMap<string, Opening>;
  readonly pieces: ReadonlyMap<string, Piece>;
  readonly rooms: readonly NamedRoom[];
  readonly steps: ReadonlyMap<string, FloorStep>;
  readonly levels: readonly Level[];
}

export const LIMITS = {
  wallLength: { min: 80 },
  thickness: { min: 10, max: 2_000 },
  size: { max: 100_000 },
  opening: { min: 300, max: 10_000 },
  aboveFloor: { min: 0, max: 10_000 },
  /** As far as `aboveFloor` goes from the lowest and the highest level. */
  bottom: { min: -3_000, max: 13_000 },
  levelHeight: { min: -3_000, max: 3_000 },
  levelCeiling: { min: 1_000, max: 10_000 },
  stepPoints: { min: 2, max: 100, minClosed: 3 },
  piece: { min: 100, max: 10_000 },
  pieceHeight: { min: 10, max: 10_000 },
  pieceName: { max: 60 },
  roomName: { max: 60 },
  position: { max: 10_000_000 },
} as const;

/** How much higher the smaller side of a new step is, in millimetres. */
export const USUAL_STEP = 150;

export const ID_PATTERN = /^[a-z0-9-]{1,40}$/;

/** Of a new wall, unless another one is asked for. */
export const THICKNESS: Readonly<Record<WallKind, number>> = { wall: 300, partition: 70 };

/** Of a new opening. A double door is wider: see `usualWidth`. */
export const USUAL_SIZES = {
  door: { width: 900, height: 2_100, bottom: 0 },
  window: { width: 1_200, height: 1_200, bottom: 900 },
  plain: { width: 900, height: 2_100, bottom: 0 },
} as const;

export const usualWidth = (type: DoorType): number => (type === "double" ? 1_400 : USUAL_SIZES.door.width);

const SHAPES: Record<Shape, readonly (readonly [number, number])[]> = {
  rectangle: [[0, 0], [10_000, 0], [10_000, 8_000], [0, 8_000]],
  "l-shape": [[0, 0], [10_000, 0], [10_000, 4_000], [5_000, 4_000], [5_000, 9_000], [0, 9_000]],
  blank: [],
};

/** Starting outlines turn right, so their inside is on the right of every wall. */
export function startingPlan(shape: Shape): Plan {
  const points = SHAPES[shape];
  return {
    corners: new Map(points.map(([x, y], i) => [`c${i + 1}`, { id: `c${i + 1}`, x, y }])),
    walls: new Map(
      points.map((_, i) => {
        const wall: Wall = {
          id: `w${i + 1}`,
          start: `c${i + 1}`,
          end: `c${((i + 1) % points.length) + 1}`,
          kind: "wall",
          thickness: THICKNESS.wall,
          reference: "right",
          locked: false,
        };
        return [wall.id, wall];
      }),
    ),
    openings: new Map(),
    pieces: new Map(),
    rooms: [],
    steps: new Map(),
    levels: [],
  };
}

export function cornerOf(plan: Plan, id: string): Corner {
  const corner = plan.corners.get(id);
  if (!corner) throw new Error(`The plan has no corner ${id}.`);
  return corner;
}

export function wallOf(plan: Plan, id: string): Wall {
  const wall = plan.walls.get(id);
  if (!wall) throw new Error(`The plan has no wall ${id}.`);
  return wall;
}

/** The next unused id, such as "w5". A number is used again only when nothing after it is left. */
export function freeId(plan: Plan, letter: "c" | "w" | "o" | "f" | "t"): string {
  const ids = [...{ c: plan.corners, w: plan.walls, o: plan.openings, f: plan.pieces, t: plan.steps }[letter].keys()];
  const numbers = ids.map((id) => Number(/^[cwoft](\d{1,9})$/.exec(id)?.[1] ?? 0));
  return `${letter}${Math.max(0, ...numbers) + 1}`;
}

export const endsOf = (plan: Plan, wall: Wall): readonly [Corner, Corner] => [
  cornerOf(plan, wall.start),
  cornerOf(plan, wall.end),
];

export function directionOf(plan: Plan, wall: Wall): Point {
  const [start, end] = endsOf(plan, wall);
  return unit(subtract(end, start));
}

/** Distance from the start of the wall to the point of its line that is nearest to `p`. */
export const distanceAlong = (plan: Plan, wall: Wall, p: Point): number =>
  dot(subtract(p, cornerOf(plan, wall.start)), directionOf(plan, wall));

/** How far the wall reaches on each side of its line from start to end. */
export function reach(wall: Wall): { readonly left: number; readonly right: number } {
  if (wall.reference === "right") return { left: wall.thickness, right: 0 };
  if (wall.reference === "left") return { left: 0, right: wall.thickness };
  return { left: wall.thickness / 2, right: wall.thickness / 2 };
}

export const otherEnd = (wall: Wall, corner: string): string => (wall.start === corner ? wall.end : wall.start);

export const wallsAt = (plan: Plan, corner: string): Wall[] =>
  [...plan.walls.values()].filter((wall) => wall.start === corner || wall.end === corner);

/** Whether a corner is the end of a single wall, joined to nothing. */
export const isFree = (plan: Plan, corner: string): boolean =>
  cornerOf(plan, corner).attachedTo === undefined && wallsAt(plan, corner).length === 1;

export const attachedTo = (plan: Plan, wall: string): Corner[] =>
  [...plan.corners.values()].filter((corner) => corner.attachedTo === wall);

export const sideways = (plan: Plan, wall: Wall, by: number): Point =>
  scale(rightOf(directionOf(plan, wall)), by);

export function samePlan(a: Plan, b: Plan): boolean {
  if (a === b) return true;
  return (
    sameItems([...a.corners.values()], [...b.corners.values()]) &&
    sameItems([...a.walls.values()], [...b.walls.values()]) &&
    sameItems([...a.openings.values()], [...b.openings.values()]) &&
    sameItems([...a.pieces.values()], [...b.pieces.values()]) &&
    sameItems(a.rooms, b.rooms) &&
    sameItems(a.levels, b.levels) &&
    (a.steps === b.steps || sameSteps([...a.steps.values()], [...b.steps.values()]))
  );
}

const sameSteps = (a: readonly FloorStep[], b: readonly FloorStep[]): boolean =>
  a.length === b.length &&
  a.every((step, i) => {
    const other = b[i];
    return other !== undefined && (step === other || (step.id === other.id && step.closed === other.closed && sameItems(step.points, other.points) && sameItems(hostsOf(step), hostsOf(other))));
  });

const hostsOf = ({ from, to }: FloorStep): readonly object[] => [from ?? {}, to ?? {}];

function sameItems<T extends object>(a: readonly T[], b: readonly T[]): boolean {
  return (
    a.length === b.length &&
    a.every((item, i) => {
      const other = b[i];
      if (!other) return false;
      if (item === other) return true;
      const keys = new Set([...Object.keys(item), ...Object.keys(other)]) as Set<keyof T>;
      return [...keys].every((key) => item[key] === other[key]);
    })
  );
}
