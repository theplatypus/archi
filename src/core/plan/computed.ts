// Everything that follows from a plan, worked out once per plan.
import type { Plan } from "./model";
import { type Outlines, outlinesOf } from "./outlines";
import { type Spaces, spacesOf } from "./rooms";

export interface Computed extends Outlines, Spaces {
  /** Square millimetres. */
  readonly totalArea: number;
}

const known = new WeakMap<Plan, Computed>();

export function computed(plan: Plan): Computed {
  let result = known.get(plan);
  if (!result) {
    const spaces = spacesOf(plan);
    result = { ...outlinesOf(plan), ...spaces, totalArea: spaces.rooms.reduce((sum, room) => sum + room.area, 0) };
    known.set(plan, result);
  }
  return result;
}
