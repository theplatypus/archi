// Random edits, and what has to stay true after each one. Every new command joins `anyCall`.
import * as fc from "fast-check";
import { expect } from "vitest";
import {
  type Call,
  type Opening,
  type Plan,
  LIMITS,
  Session,
  add,
  call,
  computed,
  cornerOf,
  directionOf,
  distance as distanceBetween,
  distanceAlong,
  dot,
  edgesOf,
  endsOf,
  isFree,
  nearestPlace,
  otherEnd,
  reach,
  readProject,
  rightOf,
  samePlan,
  scale,
  spaceOf,
  subtract,
  unit,
  wallOf,
  wallsAt,
  writeProject,
} from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { contains } from "../../src/core/plan/vector";
import { problemIn } from "../../src/core/plan/rules";
import { LEFT, TOP, partitioned, withOpening, withWall } from "./build";

export const plans: Plan[] = [
  startingPlan("rectangle"),
  startingPlan("l-shape"),
  partitioned(),
  withWall(partitioned(), "q", [0, 3_000, LEFT], [4_000, 3_000, "p"], { kind: "partition", thickness: 70 }),
  // With free ends, inside a room and on their own.
  withWall(withWall(partitioned(), "q", [0, 3_000, LEFT], [2_000, 3_000]), "r", [6_000, 2_000], [8_000, 5_000], { kind: "partition", thickness: 70 }),
  withWall(withWall(withWall(startingPlan("blank"), "q", [0, 0], [4_000, 0]), "r", "q-b", [4_000, 3_000]), "s", "r-b", [500, 3_000]),
  withOpening(withOpening(withOpening(partitioned(), "o1", TOP, 2_000), "o2", TOP, 7_000, "door"), "o3", "p", 4_000, "plain"),
];

const reopened = (plan: Plan) => {
  const reading = readProject(writeProject(plan));
  return "plan" in reading && samePlan(reading.plan, plan);
};

/** Locked walls are the same ones as before, in the same place and with the same thickness. */
function expectSameLocks(before: Plan, after: Plan) {
  const lockedIn = (plan: Plan) => [...plan.walls.values()].filter((wall) => wall.locked);
  const known = lockedIn(before);
  expect(lockedIn(after)).toEqual(known.map((wall) => after.walls.get(wall.id)));
  for (const wall of known) {
    const now = after.walls.get(wall.id) ?? wall;
    expect(now.thickness).toBe(wall.thickness);
    for (const [i, corner] of endsOf(before, wall).entries()) {
      expect(distanceBetween(corner, endsOf(after, now)[i] ?? corner)).toBeLessThan(0.01);
    }
  }
}

type Action = "undo" | "redo" | ((plan: Plan) => Call);

const anyDistance = fc.oneof(fc.integer({ min: -1_500, max: 1_500 }), fc.double({ min: -15_000, max: 15_000, noNaN: true }));
const moveAny = fc
  .record({ pick: fc.nat(), distance: anyDistance })
  .map(({ pick, distance }) => (plan: Plan) => {
    const walls = [...plan.walls.keys()];
    return call("move-wall", { wall: walls[pick % walls.length] ?? "none", distance });
  });
const moveAnyCorner = fc
  .record({ pick: fc.nat(), onto: fc.option(fc.nat(), { freq: 4 }), x: anyDistance, y: anyDistance })
  .map(({ pick, onto, x, y }) => (plan: Plan) => {
    const corners = [...plan.corners.values()];
    const corner = corners[pick % corners.length];
    if (!corner) return call("move-corner", { corner: "none", x, y });
    // Exactly on another corner now and then, which snapping makes likely.
    const from = onto === null ? corner : (corners[onto % corners.length] ?? corner);
    const by = onto === null ? { x, y } : { x: 0, y: 0 };
    return call("move-corner", { corner: corner.id, x: from.x + by.x, y: from.y + by.y });
  });
const sizeAny = fc
  .record({
    pick: fc.nat(),
    length: fc.oneof(fc.integer({ min: 1, max: 15_000 }), fc.constant(8_000)),
    moves: fc.constantFrom("from" as const, "to" as const, "both" as const),
    keepAngles: fc.boolean(),
  })
  .map(({ pick, ...rest }) => (plan: Plan) => {
    const { rooms, outside } = computed(plan);
    const faces = [...rooms.map((room) => room.faces), ...outside].flat();
    const { wall, side, from, to } = faces[pick % faces.length] ?? { wall: "none", side: "left", from: "none", to: "none" };
    return call("set-size", { wall, side, from, to, ...rest });
  });
const splitAny = fc
  .record({ pick: fc.nat(), part: fc.double({ min: 0, max: 1, noNaN: true }) })
  .map(({ pick, part }) => (plan: Plan) => {
    const walls = [...plan.walls.values()];
    const wall = walls[pick % walls.length];
    const distance = wall ? Math.max(1, Math.round(distanceBetween(...endsOf(plan, wall)) * part)) : 1;
    return call("split-wall", { wall: wall?.id ?? "none", distance });
  });
const addAny = fc
  .record({
    ends: fc.tuple(...[0, 1].map(() => fc.record({ how: fc.nat({ max: 2 }), pick: fc.nat(), x: fc.integer({ min: 0, max: 100 }), y: fc.integer({ min: 0, max: 100 }) }))),
    kind: fc.constantFrom("wall" as const, "partition" as const),
  })
  .map(({ ends, kind }) => (plan: Plan) => {
    const [from, to] = ends.map(({ how, pick, x, y }) => {
      const wall = [...plan.walls.values()][pick % plan.walls.size];
      const corner = [...plan.corners.keys()][pick % plan.corners.size];
      if (how === 0 && corner !== undefined) return { corner };
      if (how === 1 && wall) return { wall: wall.id, distance: Math.max(1, (distanceBetween(...endsOf(plan, wall)) * x) / 100) };
      return { x: x * 100, y: y * 80 };
    });
    if (!from || !to) throw new Error("Two ends are missing.");
    return call("add-wall", { from, to, kind });
  });
const attachAny = fc
  // Without bias, because the smallest numbers mostly mean the first wall and its very end, which are refused.
  .record({ pick: fc.noBias(fc.nat()), onto: fc.noBias(fc.nat()), part: fc.option(fc.noBias(fc.double({ min: 0, max: 1, noNaN: true })), { freq: 1 }) })
  .map(({ pick, onto, part }) => (plan: Plan) => {
    const free = [...plan.corners.keys()].filter((id) => isFree(plan, id));
    const corner = free[pick % free.length] ?? "none";
    const wall = [...plan.walls.values()][onto % plan.walls.size];
    if (part === null || !wall) return call("attach-end", { corner, to: { corner: [...plan.corners.keys()][onto % plan.corners.size] ?? "none" } });
    return call("attach-end", { corner, to: { wall: wall.id, distance: Math.max(1, distanceBetween(...endsOf(plan, wall)) * part) } });
  });
const wallsOf = (plan: Plan, picks: readonly number[]) => picks.map((pick) => [...plan.walls.keys()][pick % plan.walls.size] ?? "none");
const thicknessAny = fc
  .record({ pick: fc.nat(), thickness: fc.oneof(fc.constantFrom(70, 200, 300), fc.integer({ min: 10, max: 2_000 })) })
  .map(({ pick, thickness }) => (plan: Plan) => call("set-thickness", { wall: wallsOf(plan, [pick])[0] ?? "none", thickness }));
const lockAny = fc
  .record({ picks: fc.array(fc.nat(), { minLength: 1, maxLength: 3 }), locked: fc.boolean() })
  .map(({ picks, locked }) => (plan: Plan) => call("set-locked", { walls: wallsOf(plan, picks), locked }));
const deleteAny = fc
  .array(fc.noBias(fc.nat()), { minLength: 1, maxLength: 2 })
  .map((picks) => (plan: Plan) => call("delete-walls", { walls: wallsOf(plan, picks) }));
const nameAny = fc
  .record({ pick: fc.nat(), name: fc.constantFrom("Kitchen", "Living room", "Office", "") })
  .map(({ pick, name }) => (plan: Plan) => {
    const { rooms } = computed(plan);
    return call("name-room", { ...(rooms[pick % rooms.length]?.labelAt ?? { x: 0, y: 0 }), name });
  });
const startAny = fc
  .constantFrom("rectangle" as const, "l-shape" as const, "blank" as const)
  .map((shape) => () => call("start-plan", { shape }));

const openingOf = (plan: Plan, pick: number): Opening | undefined => [...plan.openings.values()][pick % (plan.openings.size || 1)];
const kinds = ["door", "window", "plain"] as const;
const anyWidth = fc.oneof(fc.integer({ min: 300, max: 2_500 }), fc.double({ min: 290, max: 10_010, noNaN: true }));
/** Somewhere along a wall. Mostly brought to the nearest possible place, as the editor does. */
const anyPlace = fc.record({ onto: fc.noBias(fc.nat()), part: fc.noBias(fc.double({ min: 0, max: 1, noNaN: true })), isNearest: fc.nat({ max: 4 }).map((n) => n > 0) });
function placeFor(plan: Plan, { onto, part, isNearest }: { onto: number; part: number; isNearest: boolean }, width: number, ignored?: string) {
  const wall = [...plan.walls.values()][onto % (plan.walls.size || 1)];
  if (!wall) return { wall: "none", at: 0 };
  const wanted = distanceBetween(...endsOf(plan, wall)) * part;
  return { wall: wall.id, at: (isNearest ? nearestPlace(plan, wall.id, width, wanted, ignored)?.at : undefined) ?? wanted };
}
const placeAny = fc
  .record({ place: anyPlace, kind: fc.constantFrom(...kinds), width: anyWidth })
  .map(({ place, kind, width }) => (plan: Plan) => call("place-opening", { ...placeFor(plan, place, width), kind, width }));
const slideAny = fc.record({ pick: fc.nat(), place: anyPlace }).map(({ pick, place }) => (plan: Plan) => {
  const opening = openingOf(plan, pick);
  return call("move-opening", { opening: opening?.id ?? "none", ...placeFor(plan, place, opening?.width ?? 900, opening?.id) });
});
const setAny = fc
  .record({
    pick: fc.nat(),
    width: fc.option(anyWidth, { nil: undefined }),
    height: fc.option(fc.integer({ min: 300, max: 3_000 }), { nil: undefined }),
    type: fc.constantFrom("single" as const, "double" as const, "sliding" as const),
    keeps: fc.constantFrom("middle" as const, "start" as const, "end" as const),
  })
  .map(({ pick, type, ...rest }) => (plan: Plan) => {
    const opening = openingOf(plan, pick);
    const own = opening?.kind === "door" ? { type } : opening?.kind === "window" ? { aboveFloor: 1_000 } : {};
    return call("set-opening", { opening: opening?.id ?? "none", ...rest, ...own });
  });
const deleteOpeningAny = fc.nat().map((pick) => (plan: Plan) => call("delete-openings", { openings: [openingOf(plan, pick)?.id ?? "none"] }));

const anyCall = fc.oneof({ weight: 6, arbitrary: moveAny }, { weight: 6, arbitrary: moveAnyCorner }, { weight: 6, arbitrary: sizeAny }, { weight: 3, arbitrary: splitAny }, { weight: 4, arbitrary: addAny }, { weight: 5, arbitrary: attachAny }, { weight: 3, arbitrary: thicknessAny }, { weight: 1, arbitrary: lockAny }, { weight: 2, arbitrary: deleteAny }, { weight: 3, arbitrary: nameAny }, { weight: 1, arbitrary: startAny }, { weight: 9, arbitrary: placeAny }, { weight: 4, arbitrary: slideAny }, { weight: 3, arbitrary: setAny }, { weight: 1, arbitrary: deleteOpeningAny });
export const anyAction: fc.Arbitrary<Action> = fc.oneof(
  { weight: 8, arbitrary: anyCall },
  { weight: 1, arbitrary: fc.constantFrom("undo" as const, "redo" as const) },
);

export const nothingSeen = () => ({ asked: 0, changed: 0, refused: 0, joined: 0, deleted: 0, stuck: 0, placed: 0, slid: 0, resized: 0, kept: 0, pushed: 0 });

const OPENING_COMMANDS = ["place-opening", "move-opening", "set-opening", "delete-openings"];
/**
 * Whether the shapes of walls overlap around a corner: they meet at a small angle, or are almost in line but not quite.
 * An opening may then touch another wall there. See research.md, section 2.
 */
function isSharp(plan: Plan, corner: string): boolean {
  const { attachedTo } = cornerOf(plan, corner);
  const walls = wallsAt(plan, corner);
  const along = attachedTo === undefined ? [] : [directionOf(plan, wallOf(plan, attachedTo))];
  const around = [...walls.map((wall) => unit(subtract(cornerOf(plan, otherEnd(wall, corner)), cornerOf(plan, corner)))), ...along, ...along.map((way) => scale(way, -1))];
  const least = Math.cos(((walls.length > 2 ? 45 : 20) * Math.PI) / 180);
  return around.some((one, i) => around.slice(i + 1).some((other) => Math.abs(dot(one, other)) > least && dot(one, other) > 1e-9 - 1));
}

/** Like `expect`, but fast enough to ask several times for every opening after every edit. */
function must(isTrue: boolean, what: string, ...details: unknown[]) {
  if (!isTrue) throw new Error(`${what}: ${JSON.stringify(details)}`);
}

/** FR-008 and FR-009, from the shapes of the walls instead of the free space that the rules use. */
function expectRoomFor(plan: Plan, opening: Opening) {
  for (const size of [opening.width, opening.height]) {
    must(size >= LIMITS.opening.min && size <= LIMITS.opening.max, "The size is allowed", opening);
  }
  const wall = wallOf(plan, opening.wall);
  const start = cornerOf(plan, wall.start);
  const direction = directionOf(plan, wall);
  const { from, to } = edgesOf(opening);
  for (const other of plan.openings.values()) {
    if (other.wall !== wall.id || other.id === opening.id) continue;
    must(Math.abs(other.at - opening.at) > (other.width + opening.width) / 2 - 0.02, "Openings don't overlap", opening, other);
  }
  const { left, right } = reach(wall);
  // Points at both edges and in the middle, by how far they are to the right of the wall. The space left along the wall
  // is more than another wall takes at the smallest angle that isn't sharp.
  const pointsAt = (...away: number[]) =>
    away.flatMap((by) => [from + 3, opening.at, to - 3].map((at) => add(start, add(scale(direction, at), scale(rightOf(direction), by)))));
  const own = computed(plan).walls.get(wall.id)?.points ?? [];
  if (![wall.start, wall.end].some((id) => isSharp(plan, id))) {
    must(pointsAt(right - 1, 1 - left).every((point) => contains(own, point)), "The opening is inside its wall", opening);
  }
  const beside = pointsAt(right + 1, -left - 1);
  for (const other of plan.walls.values()) {
    if (other.id === wall.id) continue;
    const joined = [other.start, other.end].filter((id) => id === wall.start || id === wall.end || cornerOf(plan, id).attachedTo === wall.id);
    const outline = computed(plan).walls.get(other.id)?.points;
    if (joined.length === 0 || joined.some((id) => isSharp(plan, id)) || !outline) continue;
    must(!beside.some((point) => contains(outline, point)), "No wall is in the way", opening, other);
  }
}

/** Openings only disappear when asked, and only move when their wall does or something pushes them. */
function expectOpeningsFollow(before: Plan, after: Plan, { name, input }: Call, seen: ReturnType<typeof nothingSeen>) {
  if (name === "start-plan") return;
  const named = input as { openings?: string[]; walls?: string[]; opening?: string };
  const isAboutOpenings = OPENING_COMMANDS.includes(name);
  if (isAboutOpenings) {
    must(after.walls === before.walls && after.corners === before.corners, "Walls stay", name);
  }
  for (const opening of before.openings.values()) {
    const now = after.openings.get(opening.id);
    if (!now) {
      const isAsked = name === "delete-openings" ? named.openings?.includes(opening.id) : name === "delete-walls" && named.walls?.includes(opening.wall);
      must(isAsked === true, "Openings only disappear when asked", name, input, opening);
      continue;
    }
    if (isAboutOpenings) {
      must(now === opening || named.opening === opening.id, "Other openings stay", name, input, opening);
      continue;
    }
    must(JSON.stringify({ ...now, at: 0, wall: "" }) === JSON.stringify({ ...opening, at: 0, wall: "" }), "Only the place changes", name, opening, now);
    must(now.wall === opening.wall || name === "split-wall", "The wall stays", name, opening, now);
    const [wall, nowWall] = [wallOf(before, opening.wall), wallOf(after, now.wall)];
    const [was, is] = [directionOf(before, wall), directionOf(after, nowWall)];
    if (distanceBetween(was, is) > 1e-10) continue;
    const place = add(cornerOf(before, wall.start), scale(was, opening.at));
    if (Math.abs(distanceAlong(after, nowWall, place) - now.at) < 1e-4) {
      seen.kept += 1;
      continue;
    }
    seen.pushed += 1;
    const space = spaceOf(after, now.id);
    const edges = edgesOf(now);
    must(
      space !== undefined && (Math.abs(edges.from - space.from) < 0.02 || Math.abs(edges.to - space.to) < 0.02),
      "What moved touches what pushed it",
      name,
      input,
      opening,
      now,
      space,
    );
  }
}

/** Does one thing, checks everything that has to stay true, and counts what happened in `seen`. */
export function act(session: Session, action: Action, seen: ReturnType<typeof nothingSeen>) {
  seen.asked += 1;
  const { plan, revision } = session;
  if (typeof action === "string") session[action]();
  else {
    const command = action(plan);
    const answer = session.run({ commands: [command], origin: { kind: "user" } });
    if (command.name === "delete-walls" && answer.status === "refused" && "reason" in answer.refusal && answer.refusal.reason !== "locked") seen.stuck += 1;
    if (command.name === "delete-walls" && answer.status === "accepted") seen.deleted += 1;
    if (command.name === "attach-end" && answer.status === "accepted") seen.joined += 1;
    if (answer.status === "accepted") {
      if (command.name === "place-opening") seen.placed += 1;
      if (command.name === "move-opening") seen.slid += 1;
      if (command.name === "set-opening") seen.resized += 1;
      expectOpeningsFollow(plan, session.plan, command, seen);
    }
    if (command.name !== "set-locked" && command.name !== "start-plan") expectSameLocks(plan, session.plan);
    if (answer.status !== "accepted") {
      seen.refused += 1;
      expect(session.plan).toBe(plan);
    }
  }
  if (session.plan === plan) return;
  seen.changed += 1;
  expect(session.revision).toBe(revision + 1);
  expect(problemIn(session.plan)).toBeUndefined();
  for (const opening of session.plan.openings.values()) expectRoomFor(session.plan, opening);
  for (const { outline } of computed(session.plan).rooms) {
    expect(session.plan.rooms.filter((named) => contains(outline, named)).length).toBeLessThanOrEqual(1);
  }
}

export function expectAllUndone(session: Session, start: Plan) {
  const last = session.plan;
  expect(reopened(last)).toBe(true);
  const steps = session.history.done.length;
  while (session.undo());
  expect(session.plan).toBe(start);
  for (let i = 0; i < steps; i++) session.redo();
  expect(session.plan).toBe(last);
}
