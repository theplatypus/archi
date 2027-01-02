// Places of what can be selected, for what is drawn beside it or over it on screen.
import { type Plan, type Point, boxOf, computed, edgesOf, endsOf, levelAt, underPiece, wallOf } from "../../core";
import type { Marks } from "../changes";
import { placesOn } from "../openings";
import { levelsOf, reachesOf } from "./levels";
import type { Place } from "./shapes";
import { heightsOf } from "./walls";

const known = new WeakMap<Plan, { readonly ceiling: number; readonly reaches: ReturnType<typeof reachesOf> }>();

/** Asked for many openings of the same plan. */
function reachOf(plan: Plan, ceiling: number, wall: string) {
  let found = known.get(plan);
  if (found?.ceiling !== ceiling) known.set(plan, (found = { ceiling, reaches: reachesOf(plan, ceiling) }));
  return found.reaches.get(wall);
}

const highOf = (plan: Plan, ceiling: number, wall: string): number => reachOf(plan, ceiling, wall)?.high ?? ceiling;
const lowOf = (plan: Plan, ceiling: number, wall: string): number => reachOf(plan, ceiling, wall)?.low ?? 0;

/** The corners of the hole of an opening, on one face of its wall or between both. */
export function holeOf(plan: Plan, ceiling: number, id: string, face: "left" | "right" | "middle" = "middle"): readonly [Place, Place, Place, Place] {
  const opening = plan.openings.get(id);
  if (!opening) throw new Error(`There is no opening ${id}.`);
  const { on, faces } = placesOn(plan, opening.wall);
  const side = face === "middle" ? (faces.left + faces.right) / 2 : faces[face];
  const edges = edgesOf(opening);
  const { from, to } = heightsOf(opening, highOf(plan, ceiling, opening.wall));
  const [a, b] = [on(edges.from, side), on(edges.to, side)];
  return [[a.x, from, a.y], [b.x, from, b.y], [b.x, to, b.y], [a.x, to, a.y]];
}

const between = (a: Place, b: Place): Place => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** The middle of the top of each. */
export function topOfWall(plan: Plan, ceiling: number, id: string): Place {
  const [start, end] = endsOf(plan, wallOf(plan, id));
  return [(start.x + end.x) / 2, highOf(plan, ceiling, id), (start.y + end.y) / 2];
}

export function topOfOpening(plan: Plan, ceiling: number, id: string): Place {
  const [, , right, left] = holeOf(plan, ceiling, id);
  return between(left, right);
}

export function topOfPiece(plan: Plan, id: string): Place {
  const piece = plan.pieces.get(id);
  if (!piece) throw new Error(`There is no piece ${id}.`);
  return [piece.x, underPiece(plan, piece).height + piece.aboveFloor + piece.height, piece.y];
}

/** Around a piece, at a height above the main one of the floor. `more` millimetres outside it. */
export const aroundPiece = (plan: Plan, id: string, up: number, more = 0): readonly Place[] => {
  const piece = plan.pieces.get(id);
  return piece ? boxOf({ ...piece, width: piece.width + 2 * more, depth: piece.depth + 2 * more }).map(({ x, y }): Place => [x, up, y]) : [];
};

const at = (points: readonly Point[], up: number): readonly Place[] => points.map(({ x, y }): Place => [x, up, y]);

/** The sides of a step, upright. */
export const sidesOf = (plan: Plan, step: string): (readonly Place[])[] =>
  (levelsOf(plan).sides.get(step) ?? []).map(({ start, end, left, right }) => [...at([start, end], left.height), ...at([end, start], right.height)]);

/** Around a level, at its height. */
export function aroundLevel(plan: Plan, inside: Point): (readonly Place[])[] {
  const level = levelAt(plan, inside);
  return level ? [level.outline, ...level.holes].map((points) => at(points, level.height)) : [];
}

/** What is new or different, each with a name of its own, and closed lines around it. Without what isn't there any more. */
export function outlinesOf(plan: Plan, ceiling: number, { walls, openings, pieces, steps, levels }: Marks): { readonly key: string; readonly lines: readonly (readonly Place[])[] }[] {
  return [
    ...walls.map((id) => {
      const points = computed(plan).walls.get(id)?.points;
      return { key: `wall ${id}`, lines: points ? [at(points, highOf(plan, ceiling, id)), at(points, lowOf(plan, ceiling, id))] : [] };
    }),
    ...openings.map((id) => ({ key: `opening ${id}`, lines: plan.openings.has(id) ? (["left", "right"] as const).map((face) => holeOf(plan, ceiling, id, face)) : [] })),
    ...pieces.map((id) => {
      const piece = plan.pieces.get(id);
      const top = piece ? topOfPiece(plan, id)[1] : 0;
      return { key: `piece ${id}`, lines: piece ? [aroundPiece(plan, id, top), aroundPiece(plan, id, top - piece.height)] : [] };
    }),
    ...steps.map((id) => ({ key: `step ${id}`, lines: sidesOf(plan, id) })),
    ...levels.map((inside, i) => ({ key: `level ${i}`, lines: aroundLevel(plan, inside) })),
  ].filter(({ lines }) => lines.length > 0);
}
