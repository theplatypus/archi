// Heights stay with their level through every edit. See research.md of levels, section 3.
import { withLevels } from "./computed";
import { type Space, isIn, spacesIn } from "./levels";
import { type Level, type Plan, directionOf, endsOf } from "./model";
import { cross, distance, subtract } from "./vector";

const ON_THE_LINE = 0.001;

/**
 * Finds the level that each one was before, and gives it its height and ceiling. A height whose room is open keeps its point, and so returns
 * when the room is closed again.
 */
export function keepLevels(before: Plan, after: Plan): Plan {
  // A command that sets the heights itself has the last word.
  if (after.levels !== before.levels || before.levels.length === 0) return after;
  if (after.steps === before.steps && after.walls === before.walls && after.corners === before.corners) return after;
  const [was, now] = [spacesIn(before), spacesIn(after, before)];
  const same = new Set(was.filter((space) => now.includes(space)));
  const old = was.filter((space) => !same.has(space)).map((space) => ({ space, level: before.levels.find((level) => isIn(space, level)) }));
  const fresh = now.filter((space) => !same.has(space));
  const followed = somethingMoved(before, after) ? followedIn(old, fresh) : new Map<Space, (typeof old)[number]>();

  const placed = new Set<Level>();
  const kept = new Map<Level, Level[]>();
  const waiting: Space[] = [];
  for (const space of fresh) {
    const from = followed.get(space) ?? largest(old, ({ space: other }) => overlaps(space, other));
    if (!from) waiting.push(space);
    else if (from.level) kept.set(from.level, [...(kept.get(from.level) ?? []), moved(from.level, space)]);
  }
  for (const { level } of old) if (level) placed.add(level);
  const levels: Level[] = [];
  const taken = new Set<Space>();
  for (const level of before.levels) {
    const places = kept.get(level);
    if (places) {
      levels.push(...places);
      continue;
    }
    const around = now.find((space) => isIn(space, level));
    // Its level became part of a larger one.
    if (around && placed.has(level)) continue;
    // A room that was open and is closed again takes one of the heights that waited in it.
    if (around && !same.has(around)) {
      if (!waiting.includes(around) || taken.has(around)) continue;
      taken.add(around);
    }
    levels.push(level);
  }
  const isSame = levels.length === before.levels.length && levels.every((level, i) => level === before.levels[i]);
  return isSame ? after : withLevels(after, levels);
}

const moved = (level: Level, space: Space): Level => (isIn(space, level) ? level : { ...level, x: space.inside.x, y: space.inside.y });

const largest = <T extends { readonly space: Space }>(spaces: readonly T[], isWanted: (one: T) => boolean): T | undefined =>
  spaces.filter(isWanted).sort((a, b) => b.space.area - a.space.area)[0];

/**
 * What each space was before its walls or steps moved, by the edges that it still has. One with all the same edges comes first. A step that goes
 * through several rooms has the same names in each, so the room counts too, unless a platform has gone to another one.
 */
function followedIn<T extends { readonly space: Space }>(old: readonly T[], fresh: readonly Space[]): Map<Space, T> {
  const found = new Map<Space, T>();
  for (const space of fresh) {
    const beside = old.filter((one) => shares(space.around, one.space.around) && shares(space.edges, one.space.edges));
    const from = beside.find((one) => isSameSet(space.edges, one.space.edges)) ?? largest(beside, () => true);
    if (from) found.set(space, from);
  }
  const used = new Set(found.values());
  for (const space of fresh) {
    const from = found.has(space) ? undefined : largest(old, (one) => !used.has(one) && shares(space.edges, one.space.edges));
    if (from) found.set(space, from);
  }
  return found;
}

const isSameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((item) => b.has(item));
const shares = (a: ReadonlySet<string>, b: ReadonlySet<string>) => [...a].some((item) => b.has(item));
const overlaps = (a: Space, b: Space) => isIn(a, b.inside) || isIn(b, a.inside);

/** Whether a wall or a step that was there already has changed its place or its thickness. */
function somethingMoved(before: Plan, after: Plan): boolean {
  for (const wall of before.walls.values()) {
    const now = after.walls.get(wall.id);
    if (!now || (now === wall && after.corners === before.corners)) continue;
    if (now.thickness !== wall.thickness || now.reference !== wall.reference) return true;
    const [was, ends] = [endsOf(before, wall), endsOf(after, now)];
    const direction = directionOf(before, wall);
    // The half of a wall that was split has another end, but is still on its line.
    const isElsewhere = ends.some((corner, i) => (corner.id === was[i]?.id ? distance(corner, was[i]) > 0 : Math.abs(cross(subtract(corner, was[0]), direction)) > ON_THE_LINE));
    if (isElsewhere) return true;
  }
  for (const step of before.steps.values()) {
    const now = after.steps.get(step.id);
    if (now && now.points !== step.points) return true;
  }
  return false;
}
