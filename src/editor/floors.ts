// Which floor is shown, what is seen of the others, and typing the settings of a floor. See "Editor" in data-model.md of several levels.
import {
  FLOOR_LIMITS,
  type Call,
  type Face,
  type Floor,
  type Gap,
  type Home,
  type Part,
  type Plan,
  type Point,
  type Session,
  type Step,
  type Transaction,
  add,
  call,
  computed,
  cornerOf,
  directionOf,
  distance,
  dot,
  findFloor,
  floorName,
  floorOf,
  floorsChanged,
  formatLength,
  gapTo,
  meet,
  nearestFloor,
  outsideFaces,
  partsApart,
  rankOf,
  reach,
  readLength,
  rightOf,
  scale,
  subtract,
  wallOf,
  wallsAt,
} from "../core";
import { type Refused, NO_LENGTH, refusedBy } from "./modes";
import { outside } from "./openings";
import type { Places } from "./snapping";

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

/** What a message about a change says after its name: on which floors, unless only the shown one is different. When that one is gone, which one is shown instead. */
export function whereChanged(before: Home, after: Home, shown: string, now: string, isGone: boolean): string {
  if (isGone) return `. ${floorName(before, shown)} is gone, this is ${floorName(after, now)}`;
  const changed = floorsChanged(before, after);
  if (changed.every((floor) => floor === shown)) return "";
  const names = changed.map((floor) => floorName(findFloor(after, floor) ? after : before, floor));
  return `, on ${names.length > 3 ? `${names.length} floors` : names.join(", ").replace(/, (?=[^,]*$)/, " and ")}`;
}

/** A floor just above or below the shown one. */
export interface OtherFloor {
  readonly floor: Floor;
  readonly name: string;
  /** Whether all its walls and openings are shown. Otherwise, only its outside walls where they don't line up. */
  readonly isWhole: boolean;
}

/** One that is asked for again and again during a gesture, in which neither the home nor the floor changes. */
function keptFor<T>(find: (home: Home, shown: string) => T): (home: Home, shown: string) => T {
  let last: { readonly home: Home; readonly shown: string; readonly found: T } | undefined;
  return (home, shown) => {
    if (last?.home !== home || last.shown !== shown) last = { home, shown, found: find(home, shown) };
    return last.found;
  };
}

/** The floors below and above. The one that is shown whole is the next one on the way to the ground. */
export const othersOf = keptFor((home: Home, shown: string): readonly OtherFloor[] => {
  const at = home.floors.findIndex(({ id }) => id === shown);
  const rank = rankOf(home, shown);
  return [-1, 1].flatMap((by) => {
    const floor = home.floors[at + by];
    return floor ? [{ floor, name: floorName(home, floor.id), isWhole: by === -Math.sign(rank) }] : [];
  });
});

/** The places of the walls that are shown, and of the outside ones that line up. */
export const placesElsewhere = keptFor((home: Home, shown: string): Places => {
  const all = othersOf(home, shown).map(({ floor: { plan }, isWhole }): Places => {
    const outer = wallsOutside(plan);
    const walls = [...plan.walls.values()].filter(({ id }) => isWhole || outer.has(id));
    const { joints } = computed(plan);
    const ends = new Set(walls.flatMap(({ start, end }) => [start, end]));
    return {
      // The point that walls are measured from, and the middle of what is seen there.
      corners: [...ends].flatMap((id) => {
        const corner = cornerOf(plan, id);
        const middle = joints.get(id)?.middle;
        return middle && distance(middle, corner) > 1 ? [corner, middle] : [corner];
      }),
      lines: walls.map((wall) => ({ through: cornerOf(plan, wall.start), direction: directionOf(plan, wall), ...reach(wall) })),
    };
  });
  return { corners: all.flatMap(({ corners }) => corners), lines: all.flatMap(({ lines }) => lines) };
});

const wallsOutside = (plan: Plan): ReadonlySet<string> => new Set(outsideFaces(plan).map(({ wall }) => wall));

/** What is drawn of another floor. */
export interface Seen {
  /** Walls inside it, when it is shown whole. Stays the same during a gesture. */
  readonly inside: readonly (readonly Point[])[];
  /** Parts of its outside walls that don't line up with those of the plan. */
  readonly apart: readonly Apart[];
  /** Ids of the openings in all of these, when it is shown whole. */
  readonly openings: readonly string[];
}

export interface Apart extends Part {
  /** Both faces of the wall, over this part. */
  readonly outline: readonly Point[];
}

/** What is seen of another floor beside this plan, which may be that of a gesture. */
export function seenBeside(plan: Plan, { floor, isWhole }: OtherFloor): Seen {
  const faces = outsideFaces(floor.plan);
  const apart = partsApart(faces, outsideFaces(plan)).map((part) => ({ ...part, outline: outlineOf(floor.plan, faces, part) }));
  if (!isWhole) return { inside: [], apart, openings: [] };
  const outer = wallsOutside(floor.plan);
  const openings = [...floor.plan.openings.values()].filter(({ wall, at }) => {
    if (!outer.has(wall)) return true;
    const { start } = wallOf(floor.plan, wall);
    const middle = add(cornerOf(floor.plan, start), scale(directionOf(floor.plan, wallOf(floor.plan, wall)), at));
    return apart.some(({ face, from, to }) => {
      const along = dot(subtract(middle, face.start), face.direction);
      return face.wall === wall && along > from && along < to;
    });
  });
  return { inside: insideOf(floor.plan), apart, openings: openings.map(({ id }) => id) };
}

const insides = new WeakMap<Plan, Seen["inside"]>();

function insideOf(plan: Plan): Seen["inside"] {
  let found = insides.get(plan);
  if (!found) {
    const outer = wallsOutside(plan);
    const { walls, joints } = computed(plan);
    found = [
      ...[...walls.values()].filter(({ wall }) => !outer.has(wall)).map(({ points }) => points),
      ...[...joints.values()].filter(({ corner, points }) => points.length > 4 && !wallsAt(plan, corner).some(({ id }) => outer.has(id))).map(({ points }) => points),
    ];
    insides.set(plan, found);
  }
  return found;
}

/** Corners sharper than this are cut straight. As a number of times the thickness. */
const LONGEST_POINT = 4;

/** From the outer face to the inner one. At a corner of the floor, it ends like the wall itself. */
function outlineOf(plan: Plan, faces: readonly Face[], { face, from, to }: Part): readonly Point[] {
  const inwards = (one: Face) => scale(rightOf(one.direction), -wallOf(plan, one.wall).thickness);
  const on = (along: number) => add(face.start, scale(face.direction, along));
  const inner = (along: number, isCorner: boolean, beside: Face | undefined) => {
    const straight = add(on(along), inwards(face));
    const corner = isCorner && beside ? meet(straight, face.direction, add(beside.start, inwards(beside)), beside.direction) : undefined;
    return corner && distance(corner, straight) < LONGEST_POINT * wallOf(plan, face.wall).thickness ? corner : straight;
  };
  const before = faces.find(({ end }) => distance(end, face.start) < 1);
  const after = faces.find(({ start }) => distance(start, face.end) < 1);
  return [on(from), on(to), inner(to, to > face.length - 1, after), inner(from, from < 1, before)];
}

export interface FloorGap extends Gap {
  readonly name: string;
  /** From the face of the shown floor to that of the other one. */
  readonly start: Point;
  readonly end: Point;
}

/** Pixels from the end of a wall to the first distance, and from there to the next one. */
const GAP_FROM_END = 32;
const GAP_APART = 26;

/** How far an outside wall is from those of the other floors. Near its lower or left end, away from its toolbar. */
export function gapsOf(plan: Plan, wall: string, others: readonly OtherFloor[], pixel: number): FloorGap[] {
  const found: FloorGap[] = [];
  for (const face of outsideFaces(plan)) {
    if (face.wall !== wall) continue;
    for (const { floor, name } of others) {
      const gap = gapTo(face, outsideFaces(floor.plan));
      if (!gap) continue;
      const { x, y } = face.direction;
      const isStart = Math.abs(y) > Math.abs(x) ? y < 0 : x > 0;
      // Floors at the same distance share one line, but both are said.
      const same = found.findIndex((other) => other.face === face && Math.abs(other.away - gap.away) < 1);
      const place = same < 0 ? found.length : same;
      const off = Math.min((gap.to - gap.from) / 2, (GAP_FROM_END + GAP_APART * place) * pixel);
      const start = add(face.start, scale(face.direction, isStart ? gap.from + off : gap.to - off));
      found.push({ ...gap, name, start, end: add(start, scale(rightOf(face.direction), gap.away)) });
    }
  }
  return found;
}

/** As a screen reader says it: "Floor 1 is 50 cm further out". */
export const sayGap = ({ name, away }: FloorGap): string => `${name} is ${formatLength(Math.abs(away))} cm further ${away > 0 ? "out" : "in"}`;

/** What can be typed in the settings of a floor. */
export type FloorSetting = "name" | "ceiling" | "thickness";

/** Typing a setting of the shown floor. */
export interface SettingFloor extends Partial<Refused> {
  readonly kind: "floor-setting";
  readonly floor: string;
  readonly setting: FloorSetting;
  readonly text: string;
  /** With what is typed, as far as it is possible. No plan is different in it. */
  readonly previewHome: Home;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
}

export function typeFloorSetting(session: Session, floor: string, setting: FloorSetting, text: string): SettingFloor {
  const open = { kind: "floor-setting", floor, setting, text, previewHome: session.home } as const;
  const attempt = (command: Call, label: string): SettingFloor => {
    const transaction: Transaction = { commands: [command], origin: { kind: "user" }, label };
    const answer = session.run({ ...transaction, dryRun: true });
    return answer.status === "accepted" ? { ...open, previewHome: answer.home, transaction } : { ...open, ...(refusedBy(answer) ?? { reason: "Not possible" }) };
  };
  if (setting === "name") return attempt(call("set-floor", { floor, name: text }), "Rename floor");
  const length = readLength(text);
  if (length === undefined) return { ...open, reason: NO_LENGTH };
  // What the field already said, as for a wall.
  if (length === Math.round(floorOf(session.home, floor)[setting])) return open;
  const reason = outside(FLOOR_LIMITS[setting], length);
  return reason === undefined ? attempt(call("set-floor", { floor, [setting]: length }), "Change floor") : { ...open, reason };
}
