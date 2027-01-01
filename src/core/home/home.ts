// The home: its floors, each with a plan of its own. See data-model.md of several levels. A home is never changed in place.
import { computed } from "../plan/computed";
import { type Plan, samePlan, startingPlan } from "../plan/model";

export interface Floor {
  readonly id: string;
  /** Missing when the user gave none. It is then called after its place. */
  readonly name?: string;
  /** From the floor up to its ceiling. */
  readonly ceiling: number;
  /** From its ceiling up to the floor above. */
  readonly thickness: number;
  readonly plan: Plan;
}

export interface Home {
  /** From the lowest to the highest. There is always one. */
  readonly floors: readonly Floor[];
  /** The id of the ground floor. */
  readonly ground: string;
}

export const FLOOR_LIMITS = {
  count: { min: 1, max: 20 },
  name: { max: 60 },
  ceiling: { min: 1_000, max: 10_000 },
  thickness: { min: 0, max: 1_000 },
} as const;

/** Of a new floor, unless something else is asked for. */
export const USUAL_FLOOR = { ceiling: 2_500, thickness: 200 } as const;

export const homeOf = (plan: Plan = startingPlan("rectangle")): Home => ({ floors: [{ id: "s1", ...USUAL_FLOOR, plan }], ground: "s1" });

export const findFloor = (home: Home, id: string): Floor | undefined => home.floors.find((floor) => floor.id === id);

export function floorOf(home: Home, id: string): Floor {
  const floor = findFloor(home, id);
  if (!floor) throw new Error(`The home has no floor ${id}.`);
  return floor;
}

/** The next unused id, such as "s2". */
export function freeFloorId({ floors }: Home): string {
  return `s${Math.max(0, ...floors.map(({ id }) => Number(/^s(\d{1,9})$/.exec(id)?.[1] ?? 0))) + 1}`;
}

/** 0 for the ground floor, 1 for the one above it, -1 for the one below. */
export function rankOf({ floors, ground }: Home, id: string): number {
  const at = (wanted: string) => floors.findIndex((floor) => floor.id === wanted);
  return at(id) - at(ground);
}

function usualName(rank: number): string {
  if (rank === 0) return "Ground floor";
  if (rank > 0) return `Floor ${rank}`;
  return rank === -1 ? "Basement" : `Basement ${-rank}`;
}

/** What a floor is called after its place, until the user gives it a name. */
export const usualNameOf = (home: Home, id: string): string => usualName(rankOf(home, id));

export const floorName = (home: Home, id: string): string => floorOf(home, id).name ?? usualNameOf(home, id);

/** How high a floor lies above the ground floor, or below it with a minus. */
export function liesAt(home: Home, id: string): number {
  const rank = rankOf(home, id);
  const ground = home.floors.findIndex((floor) => floor.id === home.ground);
  const between = rank > 0 ? home.floors.slice(ground, ground + rank) : home.floors.slice(ground + rank, ground);
  const height = between.reduce((sum, { ceiling, thickness }) => sum + ceiling + thickness, 0);
  return rank < 0 ? -height : height;
}

/** In square millimetres, of all floors. */
export const homeArea = ({ floors }: Home): number => floors.reduce((sum, { plan }) => sum + computed(plan).totalArea, 0);

/** The same home with another plan on one of its floors. Every other floor stays the same object. */
export function withPlan(home: Home, id: string, plan: Plan): Home {
  if (floorOf(home, id).plan === plan) return home;
  return { ...home, floors: home.floors.map((floor) => (floor.id === id ? { ...floor, plan } : floor)) };
}

const sameFloor = (a: Floor, b: Floor): boolean =>
  a === b || (a.id === b.id && a.name === b.name && a.ceiling === b.ceiling && a.thickness === b.thickness && samePlan(a.plan, b.plan));

export const sameHome = (a: Home, b: Home): boolean =>
  a === b ||
  (a.ground === b.ground && a.floors.length === b.floors.length && a.floors.every((floor, i) => floor === b.floors[i] || sameFloor(floor, b.floors[i] ?? floor)));

/** The floors that a change is about: new, gone or different ones. Those that are still there come first, from the lowest. */
export function floorsChanged(before: Home, after: Home): string[] {
  const isSame = (floor: Floor) => {
    const was = findFloor(before, floor.id);
    return was !== undefined && sameFloor(was, floor);
  };
  const gone = before.floors.filter(({ id }) => !findFloor(after, id));
  return [...after.floors.filter((floor) => !isSame(floor)), ...gone].map(({ id }) => id);
}

/** The floor itself, or when it is gone, the nearest one that was below it, or else above it. */
export function nearestFloor(before: Home, after: Home, id: string): string {
  if (findFloor(after, id)) return id;
  const at = before.floors.findIndex((floor) => floor.id === id);
  const around = at < 0 ? [] : [...before.floors.slice(0, at + 1).toReversed(), ...before.floors.slice(at + 1)];
  return around.find((floor) => findFloor(after, floor.id))?.id ?? after.ground;
}
