// Walls with real holes, their joints and feet, and what is in the holes: doors, windows and nothing. See "Walls and openings" in contracts/shapes.md
// of the 3D view, and research.md, section 4.
import { type Door, type Opening, type Plan, type Point, type Window, computed, edgesOf } from "../../core";
import { placesOn } from "../openings";
import { COLOURS, type Tone, inTone } from "./colours";
import type { Reach } from "./levels";
import type { Place, Shaper } from "./shapes";

/** How high the dark foot of a wall is, which stays when the wall fades. */
const FOOT = 70;

/** Where one floor is among those that are drawn. */
export interface Storey {
  /** Of its main height. */
  readonly at: number;
  /** Of its lowest level. */
  readonly lowest: number;
  readonly areUneven: boolean;
  /** Where walls end when a sunken part of the floor above is in the way. */
  readonly cut?: number;
  /** A floor below the shown one is plain. */
  readonly isBelow: boolean;
}

interface WallParts {
  readonly wall: Shaper;
  /** What is under the main height. It doesn't fade. */
  readonly under: Shaper;
  /** Only for the shown floor. */
  readonly foot?: Shaper;
}

/** Of the hole in the wall, from the main height. It ends where the wall does. */
export function heightsOf(opening: Opening, high: number): { readonly from: number; readonly to: number } {
  return { from: Math.min(opening.bottom, high), to: Math.min(opening.bottom + opening.height, high) };
}

const highOf = ({ cut }: Storey, reach: Reach): number => (cut === undefined ? reach.high : cut);

type Line = readonly [Point, Point];

/** The lines around all walls together, as on the plan, by the wall they belong to. Where walls meet, there is none between them. */
export function linesAround(plan: Plan): ReadonlyMap<string, readonly Line[]> {
  const { rooms, outside } = computed(plan);
  const lines = new Map<string, Line[]>();
  for (const faces of [...rooms.map((room) => room.faces), ...outside]) {
    for (const [i, { wall, start, end, length }] of faces.entries()) {
      // Between two faces, there is the end of a wall.
      const { start: next } = faces[(i + 1) % faces.length] ?? { start: end };
      const own: Line[] = length > 0 ? [[start, end], [end, next]] : [[end, next]];
      lines.set(wall, [...(lines.get(wall) ?? []), ...own]);
    }
  }
  return lines;
}

/** A wall from its outline, cut at the edges of its openings. `around` is its part of `linesAround`. */
export function buildWall(into: WallParts, plan: Plan, id: string, outline: readonly Point[], around: readonly Line[], openings: readonly Opening[], reach: Reach, storey: Storey, tone: Tone): void {
  const { on, faces } = placesOn(plan, id);
  const [startLeft, startRight, endRight, endLeft] = outline;
  if (!startLeft || !startRight || !endRight || !endLeft) return;
  const { at, lowest, areUneven } = storey;
  const high = highOf(storey, reach);
  const colour = tone === "usual" ? (storey.isBelow ? COLOURS.plain : COLOURS.wall) : inTone(tone, COLOURS.wall).fill;
  const { ink } = inTone(tone, COLOURS.wall);
  const cap = tone === "usual" ? COLOURS.cut : ink;

  /** Without a place, from its very start or up to its very end, which are as slanted as on the plan. */
  const stretch = (from?: number, to?: number): readonly [Point, Point, Point, Point] => [
    from === undefined ? startRight : on(from, faces.right),
    to === undefined ? endRight : on(to, faces.right),
    to === undefined ? endLeft : on(to, faces.left),
    from === undefined ? startLeft : on(from, faces.left),
  ];
  const upright = (points: readonly Point[], from: number, to: number) => into.wall.block(points, at + from, at + to, colour, { top: to >= high ? cap : colour, lines: "none" });
  const foot = (points: readonly Point[]) => into.foot?.block(points, at, at + Math.min(FOOT, high), cap, { lines: "none" });
  /** White down to the lowest level beside it, and the ground below that. */
  const under = (points: readonly Point[], to: number, top: typeof colour) => {
    into.under.block(points, at + lowest, at + Math.min(reach.low, to), COLOURS.slab, { top, lines: "none" });
    into.under.block(points, at + Math.max(reach.low, lowest), at + to, colour, { top, lines: "none" });
  };
  const along = ([a, b, c, d]: readonly [Point, Point, Point, Point], up: number) => {
    into.wall.line([a.x, at + up, a.y], [b.x, at + up, b.y], ink);
    into.wall.line([c.x, at + up, c.y], [d.x, at + up, d.y], ink);
  };
  const whole = (points: readonly [Point, Point, Point, Point]) => {
    upright(points, 0, high);
    foot(points);
    under(points, 0, colour);
    if (!areUneven) along(points, 0);
  };

  let last: number | undefined;
  for (const opening of openings.toSorted((a, b) => a.at - b.at)) {
    const edges = edgesOf(opening);
    const { from, to } = heightsOf(opening, high);
    whole(stretch(last, edges.from));
    const below = stretch(edges.from, edges.to);
    const isStoodIn = opening.kind !== "window";
    // Under a door, there is a sill instead. See `buildSill`.
    if (!isStoodIn) upright(below, 0, from);
    if (from > 0) {
      if (!isStoodIn) foot(below);
      if (!areUneven) along(below, 0);
    }
    under(below, Math.min(0, from), isStoodIn ? COLOURS.floor : colour);
    upright(below, to, high);
    if (to > from) {
      for (const side of [faces.left, faces.right]) {
        const corners = holeAt(on, edges, side, at + from, at + to);
        // On the floor, a hole has no lower edge.
        for (const [i, corner] of corners.entries()) if (i > 0 || from !== 0) into.wall.line(corner, corners[(i + 1) % 4] ?? corner, ink);
      }
    }
    last = edges.to;
  }
  whole(stretch(last, undefined));
  for (const [a, b] of around) into.wall.line([a.x, at + high, a.y], [b.x, at + high, b.y], ink);
  for (const { x, y } of outline) into.wall.line([x, at + reach.low, y], [x, at + high, y], ink);
}

type On = ReturnType<typeof placesOn>["on"];

/** The corners of a hole on one face of its wall, the lower edge first. */
function holeAt(on: On, { from, to }: ReturnType<typeof edgesOf>, side: number, low: number, high: number): readonly [Place, Place, Place, Place] {
  const [a, b] = [on(from, side), on(to, side)];
  return [[a.x, low, a.y], [b.x, low, b.y], [b.x, high, b.y], [a.x, high, a.y]];
}

/** What fills the corner between three walls or more. */
export function buildJoint(into: WallParts, points: readonly Point[], reach: Reach, storey: Storey): void {
  const { at, lowest } = storey;
  const colour = storey.isBelow ? COLOURS.plain : COLOURS.wall;
  into.wall.block(points, at, at + highOf(storey, reach), colour, { top: COLOURS.cut, lines: "none" });
  into.foot?.block(points, at, at + FOOT, COLOURS.cut, { lines: "none" });
  into.under.block(points, at + lowest, at + reach.low, COLOURS.slab, { lines: "none" });
  into.under.block(points, at + reach.low, at, colour, { lines: "none" });
}

/** Under a door or a plain opening that stays above a lowered floor. */
export function buildSill(into: Shaper, plan: Plan, opening: Opening, reach: Reach, storey: Storey): void {
  if (opening.kind === "window") return;
  const { on, faces } = placesOn(plan, opening.wall);
  const { from, to } = edgesOf(opening);
  const points = [on(from, faces.right), on(to, faces.right), on(to, faces.left), on(from, faces.left)];
  into.block(points, storey.at, storey.at + heightsOf(opening, highOf(storey, reach)).from, COLOURS.riser, { top: COLOURS.floor, ink: COLOURS.edge });
}

/** Of a frame, a pane of glass, a leaf of a door and the handles, in millimetres. */
const FRAME = { wide: 50, narrow: 25, deep: 50 };
const GLASS = 8;
const LEAF = 40;
const SMALLEST = 1;

/** What is in the hole. A plain opening has nothing in it, but shows when it is selected. */
export function buildOpening(into: Shaper, plan: Plan, opening: Opening, reach: Reach, storey: Storey, tone: Tone): void {
  const { on, faces } = placesOn(plan, opening.wall);
  const edges = edgesOf(opening);
  const { from, to } = heightsOf(opening, highOf(storey, reach));
  if (to - from < SMALLEST) return;
  const { ink } = inTone(tone, COLOURS.frame);
  if (tone === "chosen") for (const side of [faces.left, faces.right]) into.around(holeAt(on, edges, side, storey.at + from, storey.at + to), ink);
  /** Along the wall, across it, and upwards, with the two places of each in any order. */
  const box: Box = ([a, b], [c, d], [low, high], colour, isGlass = false) => {
    if (Math.abs(b - a) < SMALLEST || Math.abs(d - c) < SMALLEST || high - low < SMALLEST) return;
    into.block([on(a, c), on(b, c), on(b, d), on(a, d)], storey.at + low, storey.at + high, colour, isGlass ? { isGlass, lines: "none" } : { ink });
  };
  if (opening.kind === "window") buildWindow(box, opening, faces, [from, to], inTone(tone, COLOURS.frame).fill);
  if (opening.kind === "door") buildDoor(box, opening, faces, [from, to], inTone(tone, COLOURS.leaf).fill);
}

type Span = readonly [number, number];
type Box = (along: Span, across: Span, up: Span, colour: (typeof COLOURS)["frame"] | (typeof COLOURS)["glass"] | ReturnType<typeof inTone>["fill"], isGlass?: boolean) => void;
type Faces = ReturnType<typeof placesOn>["faces"];

/** Closed. Its frames and the place of its handle tell how it opens. */
function buildWindow(box: Box, { type, hinges, opensTo, at, width }: Window, faces: Faces, [low, high]: Span, frame: Parameters<Box>[3]): void {
  const [start, end] = [at - width / 2, at + width / 2];
  const middle = (faces.left + faces.right) / 2;
  const outwards = opensTo === "right" ? 1 : -1;
  // In a very thin wall, the frame is as thin.
  const deep = Math.min(FRAME.deep, faces.right - faces.left) / 2;
  const half = (low + high) / 2;
  const pane = (from: number, to: number, across = middle, wide = FRAME.wide) => {
    const thick = Math.min(wide, (to - from) / 3, (high - low) / 3);
    const frameAt: Span = [across - deep, across + deep];
    box([from, from + thick], frameAt, [low, high], frame);
    box([to - thick, to], frameAt, [low, high], frame);
    box([from + thick, to - thick], frameAt, [low, low + thick], frame);
    box([from + thick, to - thick], frameAt, [high - thick, high], frame);
    box([from + thick, to - thick], [across - GLASS / 2, across + GLASS / 2], [low + thick, high - thick], COLOURS.glass, true);
  };
  /** On the side to which it opens. */
  const handle = (along: number, up: number, isLying = false) => {
    const from = middle + outwards * deep;
    const across: Span = [from, from + outwards * 25];
    if (isLying) box([along - 60, along + 60], across, [up - 10, up + 10], COLOURS.handle);
    else box([along - 10, along + 10], across, [up - 70, up + 50], COLOURS.handle);
  };
  switch (type) {
    case "sliding": {
      // The one that slides is on the side to which the window opens.
      const over = Math.min(60, width / 10);
      const apart = Math.max(0, Math.min(35, (faces.right - faces.left) / 2 - deep)) * outwards;
      const isFirstFixed = hinges === "start";
      pane(start, at + over, middle + (isFirstFixed ? -apart : apart));
      pane(at - over, end, middle + (isFirstFixed ? apart : -apart));
      return handle(isFirstFixed ? end - 90 : start + 90, half);
    }
    case "double":
      pane(start, at);
      pane(at, end);
      return handle(at + 30, half);
    case "single":
      pane(start, end);
      return handle(hinges === "start" ? end - 30 : start + 30, half);
    case "tilting":
      pane(start, end);
      return handle(at, high - 30, true);
    case "fixed":
      return pane(start, end, middle, FRAME.narrow);
  }
}

/** Open, as on the plan. */
function buildDoor(box: Box, { type, hinges, opensTo, at, width }: Door, faces: Faces, [low, high]: Span, colour: Parameters<Box>[3]): void {
  const [start, end] = [at - width / 2, at + width / 2];
  const outwards = opensTo === "right" ? 1 : -1;
  const face = faces[opensTo];
  const up: Span = [low + Math.min(10, (high - low) / 10), high];
  if (type === "sliding") {
    const middle = at + (hinges === "start" ? -1 : 1) * width * 0.7;
    const across: Span = [face + outwards * 10, face + outwards * 50];
    box([middle - width / 2, middle + width / 2], across, up, colour);
    box([Math.min(start, middle - width / 2), Math.max(end, middle + width / 2)], across, [high, high + 30], COLOURS.handle);
    return;
  }
  const leaf = (isAtStart: boolean, wide: number) => {
    const hinge = isAtStart ? start : end - LEAF;
    box([hinge, hinge + LEAF], [face, face + outwards * wide], up, colour);
    // On the side that looks into the hole.
    const side = isAtStart ? hinge + LEAF : hinge - 30;
    const edge = face + outwards * (wide - 70);
    const height = Math.min(low + 1_000, (low + high) / 2);
    box([side, side + 30], [edge - 50, edge + 50], [height, height + 20], COLOURS.handle);
  };
  if (type === "double") {
    leaf(true, width / 2);
    leaf(false, width / 2);
  } else leaf(hinges === "start", width);
}
