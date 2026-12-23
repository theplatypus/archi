// Everything that follows from a plan, worked out once per plan.
import type { Opening, Plan } from "./model";
import { type Outlines, outlinesOf } from "./outlines";
import { type Spaces, spacesOf } from "./rooms";

export interface Computed extends Outlines, Spaces {
  /** Square millimetres. */
  readonly totalArea: number;
}

const known = new WeakMap<Plan, Computed>();

/** The same plan with other openings. What was worked out stays true, because nothing here depends on openings. */
export function withOpenings(plan: Plan, openings: ReadonlyMap<string, Opening>): Plan {
  const next = { ...plan, openings };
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
