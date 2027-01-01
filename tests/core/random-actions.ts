// Random edits, and what has to stay true after each one. Every new command joins `anyCall`.
import * as fc from "fast-check";
import { expect } from "vitest";
import {
  type Call,
  type Home,
  type Opening,
  type Piece,
  type PieceKind,
  type Plan,
  LIMITS,
  PIECE_KINDS,
  add,
  boxOf,
  call,
  computed,
  coveringsIn,
  cornerOf,
  directionOf,
  distance as distanceBetween,
  distanceAlong,
  dot,
  edgesOf,
  endsOf,
  isFree,
  nearestPlace,
  nearestPlaceFor,
  otherEnd,
  reach,
    rightOf,
  roomAround,
  samePlan,
  scale,
  spaceOf,
  subtract,
  unit,
  wallOf,
  wallUnder,
  wallsAt,
  } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { contains, surrounds } from "../../src/core/plan/vector";
import { problemIn } from "../../src/core/plan/rules";
import { LEFT, TOP, partitioned, withOpening, withPiece, withWall, writePlan, readPlan, type OneFloor } from "./build";

export const plans: Plan[] = [
  startingPlan("rectangle"),
  startingPlan("l-shape"),
  partitioned(),
  withWall(partitioned(), "q", [0, 3_000, LEFT], [4_000, 3_000, "p"], { kind: "partition", thickness: 70 }),
  // With free ends, inside a room and on their own.
  withWall(withWall(partitioned(), "q", [0, 3_000, LEFT], [2_000, 3_000]), "r", [6_000, 2_000], [8_000, 5_000], { kind: "partition", thickness: 70 }),
  withWall(withWall(withWall(startingPlan("blank"), "q", [0, 0], [4_000, 0]), "r", "q-b", [4_000, 3_000]), "s", "r-b", [500, 3_000]),
  withOpening(withOpening(withOpening(partitioned(), "o1", TOP, 2_000), "o2", TOP, 7_000, "door"), "o3", "p", 4_000, "plain"),
  // Furnished, with a piece at an angle, one in front of a window and one outside.
  withPiece(withPiece(withPiece(withPiece(withOpening(partitioned(), "o1", TOP, 2_000), "f1", 2_000, 300), "f2", 7_000, 4_000, { angle: 35, name: "Old one" }), "f3", 9_700, 1_000, { angle: 90 }), "f4", 12_000, 4_000),
];

const reopened = (plan: Plan) => {
  const reading = readPlan(writePlan(plan));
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
/** What a window can be given about how it opens. Each part may be left out. */
const anyWays = fc.record(
  {
    type: fc.constantFrom("single" as const, "double" as const, "sliding" as const, "tilting" as const, "fixed" as const),
    hinges: fc.constantFrom("start" as const, "end" as const),
    opensTo: fc.constantFrom("left" as const, "right" as const),
    alsoTilts: fc.boolean(),
  },
  { requiredKeys: [] },
);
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
  .record({ place: anyPlace, kind: fc.constantFrom(...kinds), width: anyWidth, ways: anyWays })
  .map(({ place, kind, width, ways }) => (plan: Plan) => call("place-opening", { ...placeFor(plan, place, width), kind, width, ...(kind === "window" ? ways : {}) }));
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
    ways: anyWays,
    keeps: fc.constantFrom("middle" as const, "start" as const, "end" as const),
  })
  .map(({ pick, type, ways, ...rest }) => (plan: Plan) => {
    const opening = openingOf(plan, pick);
    const own = opening?.kind === "door" ? { type } : opening?.kind === "window" ? { aboveFloor: 1_000, ...ways } : {};
    return call("set-opening", { opening: opening?.id ?? "none", ...rest, ...own });
  });
const deleteOpeningAny = fc.nat().map((pick) => (plan: Plan) => call("delete-openings", { openings: [openingOf(plan, pick)?.id ?? "none"] }));

const pieceKindsSeen = Object.keys(PIECE_KINDS) as PieceKind[];
const inOrder = (plan: Plan, pick: number): Piece | undefined => [...plan.pieces.values()][pick % (plan.pieces.size || 1)];
const anyAngle = fc.oneof(fc.constantFrom(0, 90, 180, 270), fc.double({ min: 0, max: 720, noNaN: true }));
const anySize = fc.oneof(fc.integer({ min: 100, max: 2_500 }), fc.double({ min: 90, max: 10_010, noNaN: true }));
/** Somewhere in or around the home, mostly brought to the nearest possible place as the editor does, or against a wall. */
const anyPiecePlace = fc.record({
  x: fc.noBias(fc.double({ min: -2_000, max: 12_000, noNaN: true })),
  y: fc.noBias(fc.double({ min: -2_000, max: 10_000, noNaN: true })),
  angle: anyAngle,
  how: fc.constantFrom("nearest" as const, "nearest" as const, "nearest" as const, "wall" as const, "exactly" as const),
  onto: fc.nat(),
  side: fc.constantFrom("left" as const, "right" as const),
});
function piecePlaceFor(plan: Plan, { x, y, angle, how, onto, side }: typeof anyPiecePlace extends fc.Arbitrary<infer T> ? T : never, size: Pick<Piece, "width" | "depth">) {
  const wall = [...plan.walls.values()][onto % (plan.walls.size || 1)];
  if (how === "wall" && wall) return { wall: wall.id, side, at: distanceBetween(...endsOf(plan, wall)) / 2 };
  const piece: Piece = { id: "f", kind: "other", x, y, angle, height: 1_000, aboveFloor: 0, ...size };
  return { ...(how === "nearest" ? (nearestPlaceFor(plan, piece, piece) ?? { x, y }) : { x, y }), angle };
}
const furnishAny = fc.record({ place: anyPiecePlace, kind: fc.constantFrom(...pieceKindsSeen), pick: fc.nat() }).map(({ place, kind, pick }) => (plan: Plan) => {
  // A home stays small enough to check after every edit.
  if (plan.pieces.size >= 8) return call("delete-pieces", { pieces: [inOrder(plan, pick)?.id ?? "none"] });
  const [width, depth] = PIECE_KINDS[kind].first;
  return call("place-piece", { kind, place: piecePlaceFor(plan, place, { width, depth }) });
});
const movePieceAny = fc.record({ pick: fc.nat(), place: anyPiecePlace }).map(({ pick, place }) => (plan: Plan) => {
  const piece = inOrder(plan, pick);
  return call("move-piece", { piece: piece?.id ?? "none", place: piecePlaceFor(plan, place, piece ?? { width: 600, depth: 600 }) });
});
const setPieceAny = fc
  .record({
    pick: fc.nat(),
    width: fc.option(anySize, { nil: undefined }),
    depth: fc.option(anySize, { nil: undefined }),
    height: fc.option(fc.integer({ min: 10, max: 3_000 }), { nil: undefined }),
    aboveFloor: fc.option(fc.integer({ min: 0, max: 2_000 }), { nil: undefined }),
    name: fc.option(fc.constantFrom("Old one", ""), { nil: undefined }),
    keeps: fc.option(fc.constantFrom("middle" as const, "left" as const, "right" as const, "back" as const, "front" as const), { nil: undefined }),
  })
  .map(({ pick, ...rest }) => (plan: Plan) => call("set-piece", { piece: inOrder(plan, pick)?.id ?? "none", ...rest }));
const deletePieceAny = fc.nat().map((pick) => (plan: Plan) => call("delete-pieces", { pieces: [inOrder(plan, pick)?.id ?? "none"] }));

const anyCall = fc.oneof({ weight: 6, arbitrary: moveAny }, { weight: 6, arbitrary: moveAnyCorner }, { weight: 6, arbitrary: sizeAny }, { weight: 3, arbitrary: splitAny }, { weight: 4, arbitrary: addAny }, { weight: 5, arbitrary: attachAny }, { weight: 3, arbitrary: thicknessAny }, { weight: 1, arbitrary: lockAny }, { weight: 2, arbitrary: deleteAny }, { weight: 3, arbitrary: nameAny }, { weight: 1, arbitrary: startAny }, { weight: 9, arbitrary: placeAny }, { weight: 4, arbitrary: slideAny }, { weight: 3, arbitrary: setAny }, { weight: 1, arbitrary: deleteOpeningAny }, { weight: 6, arbitrary: furnishAny }, { weight: 4, arbitrary: movePieceAny }, { weight: 3, arbitrary: setPieceAny }, { weight: 1, arbitrary: deletePieceAny });
const floorIn = ({ floors }: Home, pick: number): string => floors[pick % floors.length]?.id ?? "none";
const addFloorAny = fc
  .record({ where: fc.constantFrom("above" as const, "below" as const), walls: fc.constantFrom("same" as const, "same" as const, "none" as const) })
  .map((input) => () => call("add-floor", input));
const setFloorAny = fc
  .record({
    pick: fc.nat(),
    name: fc.option(fc.constantFrom("Attic", ""), { nil: undefined }),
    ceiling: fc.option(fc.integer({ min: 900, max: 4_000 }), { nil: undefined }),
    thickness: fc.option(fc.integer({ min: 0, max: 500 }), { nil: undefined }),
  })
  .map(({ pick, ...rest }) => (home: Home) => call("set-floor", { floor: floorIn(home, pick), ...rest }));
const deleteFloorAny = fc.nat().map((pick) => (home: Home) => call("delete-floor", { floor: floorIn(home, pick) }));
/** About the floors themselves, or about the plan of one of them. */
export const anyHomeAction = fc.oneof(
  { weight: 12, arbitrary: fc.record({ on: fc.nat(), edit: anyCall }) },
  { weight: 2, arbitrary: addFloorAny.map((floors) => ({ floors })) },
  { weight: 2, arbitrary: setFloorAny.map((floors) => ({ floors })) },
  { weight: 1, arbitrary: deleteFloorAny.map((floors) => ({ floors })) },
  { weight: 2, arbitrary: fc.constantFrom("undo" as const, "redo" as const) },
);

export const anyAction: fc.Arbitrary<Action> = fc.oneof(
  { weight: 8, arbitrary: anyCall },
  { weight: 1, arbitrary: fc.constantFrom("undo" as const, "redo" as const) },
);

export const nothingSeen = () => ({ asked: 0, changed: 0, refused: 0, joined: 0, deleted: 0, stuck: 0, placed: 0, slid: 0, resized: 0, kept: 0, pushed: 0, furnished: 0, carried: 0, changedPieces: 0, stayed: 0, aside: 0, covering: 0, turned: 0, moved: 0, stayedInOrOut: 0 });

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
  const least = Math.cos(((walls.length > 2 ? 60 : 20) * Math.PI) / 180);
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

const WAYS = ["type", "hinges", "opensTo", "alsoTilts"] as const;

/** Its ends, and where other walls end along it. */
function cornersOn(plan: Plan, id: string): string[] {
  const { start, end } = wallOf(plan, id);
  return [start, end, ...[...plan.corners.values()].filter(({ attachedTo }) => attachedTo === id).map((corner) => corner.id)];
}

/** The side of a wall that has a room, from a point on each side of it instead of the faces that the core compares. */
function insideFrom(plan: Plan, { wall: id, at }: Opening): "left" | "right" | undefined {
  const wall = wallOf(plan, id);
  const direction = directionOf(plan, wall);
  const { left, right } = reach(wall);
  const isRoom = (away: number) => roomAround(plan, add(cornerOf(plan, wall.start), add(scale(direction, at), scale(rightOf(direction), away)))) !== undefined;
  const [isLeft, isRight] = [isRoom(-left - 1), isRoom(right + 1)];
  if (isLeft === isRight) return undefined;
  return isLeft ? "left" : "right";
}

/** A window only opens in another way when asked, or when it goes to another wall, where it stays in or out. */
function expectSameWays(plan: Plan, was: Opening, now: Opening, input: Call["input"], seen: ReturnType<typeof nothingSeen>) {
  if (was.kind !== "window" || now.kind !== "window") return;
  const asked = input as Partial<Record<(typeof WAYS)[number], unknown>>;
  for (const field of WAYS) {
    if (asked[field] !== undefined) {
      must(now[field] === asked[field], "What was asked is done", field, input, now);
      if (now[field] !== was[field]) seen.turned += 1;
    } else if (field !== "opensTo" || now.wall === was.wall) {
      must(now[field] === was[field], "The rest stays", field, input, was, now);
    } else {
      seen.moved += 1;
      // Where walls overlap around a corner, a point beside one of them may be in the other, so this can't tell which side has the room.
      if ([was, now].some((opening) => cornersOn(plan, opening.wall).some((id) => isSharp(plan, id)))) continue;
      seen.stayedInOrOut += 1;
      const [before, after] = [insideFrom(plan, was), insideFrom(plan, now)];
      const isOut = before !== undefined && was.opensTo !== before;
      must(after === undefined ? now.opensTo === "right" : (now.opensTo !== after) === isOut, "It still opens in or out", input, was, now);
    }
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
      if (now !== opening) expectSameWays(after, opening, now, input, seen);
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

const PIECE_COMMANDS = ["place-piece", "move-piece", "set-piece", "delete-pieces"];

/** FR-008 and FR-009, from the walls as they are drawn instead of the shapes that the rule uses. */
function expectOutOfWalls(plan: Plan, piece: Piece) {
  for (const size of [piece.width, piece.depth]) must(size >= LIMITS.piece.min && size <= LIMITS.piece.max, "The size is allowed", piece);
  must(piece.height >= LIMITS.pieceHeight.min && piece.height <= LIMITS.pieceHeight.max, "The height is allowed", piece);
  must(piece.angle >= 0 && piece.angle < 360, "The angle is allowed", piece);
  // Points inside its box, a little further from its sides than it may go into a wall.
  const [a, b, , d] = boxOf({ ...piece, width: piece.width - 3, depth: piece.depth - 3 });
  const parts = [0, 0.25, 0.5, 0.75, 1];
  const points = parts.flatMap((i) => parts.map((j) => add(a, add(scale(subtract(b, a), i), scale(subtract(d, a), j)))));
  const far = piece.width + piece.depth;
  for (const { wall, points: outline } of computed(plan).walls.values()) {
    const isFar = [Math.min, Math.max].some((most, i) =>
      (["x", "y"] as const).some((axis) => {
        const edge = most(...outline.map((point) => point[axis]));
        return i === 0 ? edge > piece[axis] + far : edge < piece[axis] - far;
      }),
    );
    if (!isFar) must(!points.some((point) => contains(outline, point)), "The piece is out of the wall", piece, wall);
  }
}

/** FR-010, from points in front of each opening instead of the shapes that the core compares. */
function expectCoverings(plan: Plan) {
  const found = new Set(coveringsIn(plan).map(({ piece, opening }) => `${piece} ${opening}`));
  for (const opening of plan.openings.values()) {
    const wall = wallOf(plan, opening.wall);
    const direction = directionOf(plan, wall);
    const { left, right } = reach(wall);
    const bottom = opening.kind === "window" ? opening.aboveFloor : 0;
    // A little inside the zones, which are 100 deep.
    const points = [right + 2, right + 50, right + 98, -left - 2, -left - 50, -left - 98].flatMap((away) =>
      [-0.5, -0.25, 0, 0.25, 0.5].map((part) =>
        add(cornerOf(plan, wall.start), add(scale(direction, opening.at + part * (opening.width - 4)), scale(rightOf(direction), away))),
      ),
    );
    for (const piece of plan.pieces.values()) {
      const isMarked = found.has(`${piece.id} ${opening.id}`);
      const isSameHeight = piece.aboveFloor + piece.height > bottom + 0.01 && piece.aboveFloor < bottom + opening.height - 0.01;
      if (isMarked) must(isSameHeight, "Marked pieces are at the same height", piece, opening);
      else must(!isSameHeight || !points.some((point) => contains(boxOf(piece), point)), "A piece in front is marked", piece, opening);
    }
  }
}

/** Pieces only disappear when asked, and only move when asked or when a wall reaches them. */
function expectPiecesFollow(before: Plan, after: Plan, { name, input }: Call, seen: ReturnType<typeof nothingSeen>) {
  if (name === "start-plan") return;
  const named = input as { pieces?: string[]; piece?: string };
  const isAboutPieces = PIECE_COMMANDS.includes(name);
  if (isAboutPieces) must(after.walls === before.walls && after.corners === before.corners && after.openings === before.openings && after.rooms === before.rooms, "Nothing else changes", name);
  for (const piece of before.pieces.values()) {
    const now = after.pieces.get(piece.id);
    if (!now) {
      must(name === "delete-pieces" && named.pieces?.includes(piece.id) === true, "Pieces only disappear when asked", name, input, piece);
      continue;
    }
    if (isAboutPieces) {
      must(now === piece || named.piece === piece.id, "Other pieces stay", name, input, piece);
      continue;
    }
    must(JSON.stringify({ ...now, x: 0, y: 0 }) === JSON.stringify({ ...piece, x: 0, y: 0 }), "Only the place changes", name, piece, now);
    const wasInRoom = roomAround(before, piece) !== undefined;
    const isInRoom = roomAround(after, now) !== undefined;
    if (wasInRoom && name !== "delete-walls") must(isInRoom, "A piece in a room stays in a room", name, input, piece, now);
    if (now.x === piece.x && now.y === piece.y) {
      seen.stayed += 1;
      continue;
    }
    seen.aside += 1;
    must(wallUnder(after, piece) !== undefined || (wasInRoom && roomAround(after, piece) === undefined), "Only moves when a wall reaches it", name, input, piece, now);
  }
}

/** A session about one plan, or a view of one floor among others. */
type Edited = Pick<OneFloor, "plan" | "revision" | "run" | "undo" | "redo">;

/** Does one thing, checks everything that has to stay true, and counts what happened in `seen`. */
export function act(session: Edited, action: Action, seen: ReturnType<typeof nothingSeen>) {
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
      if (command.name === "place-piece") seen.furnished += 1;
      if (command.name === "move-piece") seen.carried += 1;
      if (command.name === "set-piece") seen.changedPieces += 1;
      expectOpeningsFollow(plan, session.plan, command, seen);
      expectPiecesFollow(plan, session.plan, command, seen);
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
  for (const piece of session.plan.pieces.values()) expectOutOfWalls(session.plan, piece);
  expectCoverings(session.plan);
  if (coveringsIn(session.plan).length > 0) seen.covering += 1;
  for (const { outline } of computed(session.plan).rooms) {
    expect(session.plan.rooms.filter((named) => surrounds(outline, named)).length).toBeLessThanOrEqual(1);
  }
}

export function expectAllUndone(session: OneFloor, start: Plan) {
  const last = session.plan;
  expect(reopened(last)).toBe(true);
  const steps = session.history.done.length;
  while (session.undo());
  expect(session.plan).toBe(start);
  for (let i = 0; i < steps; i++) session.redo();
  expect(session.plan).toBe(last);
}
