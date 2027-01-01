// Which floor is shown. It belongs to the view: nothing here is saved or undone. See "Showing another floor" in
// data-model.md of several levels.
import { type Home, floorsChanged, nearestFloor } from "../core";

/**
 * The floor to show after a change by the user, or after undoing or redoing one: one that it is about, so that it is seen. The shown one
 * stays if it is among them. Otherwise the lowest. When it is gone, the nearest one below is shown, or else above.
 */
export function floorAfter(before: Home, after: Home, shown: string): string {
  const changed = floorsChanged(before, after);
  const [lowest = shown] = changed;
  return nearestFloor(before, after, changed.includes(shown) ? shown : lowest);
}
