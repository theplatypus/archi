// Everything that follows from a plan, worked out once per plan.
import type { Opening, Piece, Plan } from "./model";
import { type Outlines, outlinesOf } from "./outlines";
import { type Spaces, spacesOf } from "./rooms";

export interface Computed extends Outlines, Spaces {
  /** Square millimetres. */
  readonly totalArea: number;
}

const known = new WeakMap<Plan, Computed>();

/** The same plan with other openings. What was worked out stays true, because nothing here depends on openings or pieces. */
export const withOpenings = (plan: Plan, openings: ReadonlyMap<string, Opening>): Plan => keepComputed(plan, { ...plan, openings });

/** The same for pieces. */
export const withPieces = (plan: Plan, pieces: ReadonlyMap<string, Piece>): Plan => keepComputed(plan, { ...plan, pieces });

/** The same for steps, which divide no room. */
export const withSteps = (plan: Plan, steps: Plan["steps"]): Plan => keepComputed(plan, { ...plan, steps });

/** The same for the heights of levels. */
export const withLevels = (plan: Plan, levels: Plan["levels"]): Plan => keepComputed(plan, { ...plan, levels });

function keepComputed(plan: Plan, next: Plan): Plan {
  const result = known.get(plan);
  if (result) known.set(next, result);
  return next;
}

export function computed(plan: Plan): Computed {
  let result = known.get(plan);
  if (!result) {
    const spaces = spacesOf(plan);
    result = { ...outlinesOf(plan), ...spaces, totalArea: spaces.rooms.reduce((sum, room) => sum + room.area, 0) };
    known.set(plan, result);
  }
  return result;
}
