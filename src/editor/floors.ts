// Which floor is shown. It belongs to the view: nothing here is saved or undone. See "Showing another floor" in
// data-model.md of several levels.
import { type Home, type Plan, type Step, findFloor, floorName, floorOf, floorsChanged, nearestFloor } from "../core";

/**
 * The floor to show after a change by the user, or after undoing or redoing one: one that it is about, so that it is seen. The shown one
 * stays if it is among them. Otherwise the lowest. When it is gone, the nearest one below is shown, or else above.
 */
export function floorAfter(before: Home, after: Home, shown: string): string {
  const changed = floorsChanged(before, after);
  const [lowest = shown] = changed;
  return nearestFloor(before, after, changed.includes(shown) ? shown : lowest);
}

/** The plan that fills the screen: that of the shown floor, or when it is blank, that of the nearest one below or else above, so that it doesn't jump. */
export function planToFit(home: Home, shown: string): Plan {
  const at = home.floors.findIndex(({ id }) => id === shown);
  const around = [...home.floors.slice(0, at + 1).toReversed(), ...home.floors.slice(at + 1)];
  return (around.find(({ plan }) => plan.walls.size > 0) ?? floorOf(home, shown)).plan;
}

/** The name of the floor that a step is about, when it isn't the shown one. */
export function otherFloorOf({ before, after }: Step, home: Home, shown: string): string | undefined {
  const changed = floorsChanged(before, after);
  const [lowest] = changed;
  if (lowest === undefined || changed.includes(shown)) return undefined;
  // A floor that is new or gone is only in one of them.
  const known = [home, after, before].find((one) => findFloor(one, lowest));
  return known && floorName(known, lowest);
}
