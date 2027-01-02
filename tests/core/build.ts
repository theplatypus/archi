// Small helpers to describe plans in tests. Lengths in millimetres.
import type { Answer, Call, CommandResult, Home, Refusal, Transaction } from "../../src/core";
import { describe } from "../../src/core/commands/describe-plan";
import { runCommand } from "../../src/core/commands/registry";
import { readProject, writeProject } from "../../src/core/format";
import { USUAL_FLOOR, homeOf } from "../../src/core/home/home";
import { PIECE_KINDS } from "../../src/core/plan/kinds";
import { Session } from "../../src/core/session/session";
import { type Corner, type Opening, type Piece, type Plan, type StepHost, type Wall, startingPlan } from "../../src/core/plan/model";

export const rectangle = startingPlan("rectangle");
/** Walls of the starting rectangle. */
export const [TOP, RIGHT, BOTTOM, LEFT] = ["w1", "w2", "w3", "w4"] as const;

type End = readonly [x: number, y: number, attachedTo?: string] | string;

export function withWall(plan: Plan, id: string, from: End, to: End, options: Partial<Wall> = {}): Plan {
  const corners = new Map(plan.corners);
  const end = (value: End, name: string) => {
    if (typeof value === "string") return value;
    const [x, y, attachedTo] = value;
    const corner: Corner = { id: `${id}-${name}`, x, y, ...(attachedTo === undefined ? {} : { attachedTo }) };
    corners.set(corner.id, corner);
    return corner.id;
  };
  const wall: Wall = {
    id,
    start: end(from, "a"),
    end: end(to, "b"),
    kind: "wall",
    thickness: 300,
    reference: "middle",
    locked: false,
    ...options,
  };
  return { ...plan, corners, walls: new Map(plan.walls).set(id, wall) };
}

/** The rectangle cut from top to bottom by a partition of 7 cm. */
export const partitioned = (x = 4_000): Plan =>
  withWall(rectangle, "p", [x, 0, TOP], [x, 8_000, BOTTOM], { kind: "partition", thickness: 70 });

/** The same plan, with every wall drawn from its other end. Openings aren't turned, so the plan may not have any. */
export function turnedRound(plan: Plan): Plan {
  const other = { left: "right", right: "left", middle: "middle" } as const;
  const walls = [...plan.walls.values()].map((wall) => ({ ...wall, start: wall.end, end: wall.start, reference: other[wall.reference] }));
  return { ...plan, walls: new Map(walls.map((wall) => [wall.id, wall])) };
}

export function without(plan: Plan, wall: string): Plan {
  const walls = new Map(plan.walls);
  walls.delete(wall);
  return { ...plan, walls };
}

export function withCorner(plan: Plan, id: string, x: number, y: number): Plan {
  const corner = plan.corners.get(id);
  if (!corner) throw new Error(id);
  return { ...plan, corners: new Map(plan.corners).set(id, { ...corner, x, y }) };
}

export function withLock(plan: Plan, id: string): Plan {
  const wall = plan.walls.get(id);
  if (!wall) throw new Error(id);
  return { ...plan, walls: new Map(plan.walls).set(id, { ...wall, locked: true }) };
}

/** With a window of 120 cm with two leaves, a door of 90 cm that opens inside, or a plain opening of 90 cm. */
export function withOpening(plan: Plan, id: string, wall: string, at: number, kind: Opening["kind"] = "window", width = kind === "window" ? 1_200 : 900): Plan {
  const base = { id, wall, at, width, bottom: kind === "window" ? 900 : 0 };
  const opening: Opening =
    kind === "door"
      ? { ...base, kind, height: 2_100, type: "single", hinges: "start", opensTo: "right" }
      : kind === "window"
        ? { ...base, kind, height: 1_200, type: "double", hinges: "start", opensTo: "right", alsoTilts: false }
        : { ...base, kind, height: 2_100 };
  return { ...plan, openings: new Map(plan.openings).set(id, opening) };
}

/** A wardrobe of 150 x 60 cm with its back towards the top, unless something else is asked for. */
export function withPiece(plan: Plan, id: string, x: number, y: number, given: Partial<Piece> = {}): Plan {
  const { first, height, aboveFloor } = PIECE_KINDS[given.kind ?? "wardrobe"];
  const piece: Piece = { id, kind: "wardrobe", x, y, angle: 0, width: first[0], depth: first[1], height, aboveFloor, ...given };
  return { ...plan, pieces: new Map(plan.pieces).set(id, piece) };
}

export function pieceOf(plan: Plan, id: string): Piece {
  const piece = plan.pieces.get(id);
  if (!piece) throw new Error(`The plan has no piece ${id}.`);
  return piece;
}

/** A home with one floor, `s1`, and this plan on it. */
export { homeOf };

/** What its `run` gives, without saying that it is about the only floor. */
export type PlanAnswer = Exclude<Answer, { status: "accepted" }> | (Extract<Answer, { status: "accepted" }> & { readonly plan: Plan });

/** A session about a single floor, for the many tests in which floors don't matter. Starts from a plan, and gives plans. */
export class OneFloor extends Session {
  constructor(plan: Plan = rectangle) {
    super(homeOf(plan));
  }

  get plan(): Plan {
    return onlyPlan(this.home);
  }

  override run(transaction: Transaction): PlanAnswer {
    const answer = super.run(transaction);
    if (answer.status === "refused") return { ...answer, refusal: withoutFloor(answer.refusal) };
    return answer.status === "accepted" ? { ...answer, plan: onlyPlan(answer.home), results: answer.results } : answer;
  }
}

/** The plan of a home with one floor. */
export function onlyPlan({ floors }: Home): Plan {
  const [floor] = floors;
  if (!floor || floors.length > 1) throw new Error(`There are ${floors.length} floors.`);
  return floor.plan;
}

function withoutFloor<T extends object>(given: T & { readonly floor?: string }): T {
  const { floor, ...rest } = given;
  return floor === undefined ? given : (rest as unknown as T);
}

/** Runs a command on a plan, as the only floor of a home. */
export function runOn(plan: Plan, command: Call): { readonly plan: Plan; readonly result: CommandResult } | { readonly refusal: Refusal } {
  const ran = runCommand(homeOf(plan), command);
  return "refusal" in ran ? { refusal: withoutFloor(ran.refusal) } : { plan: onlyPlan(ran.home), result: withoutFloor(ran.result) };
}

/** What describe-plan says of a plan, as the only floor of a home. */
export function describeOn(plan: Plan) {
  const { floors, pieceKinds } = describe(homeOf(plan));
  const [floor] = floors;
  if (!floor || !("corners" in floor)) throw new Error("The floor isn't described.");
  return { ...(floor as Required<typeof floor>), pieceKinds };
}

/** A project file with a single floor. */
export const writePlan = (plan: Plan): string => writeProject(homeOf(plan));

/** The plan of a project file with a single floor. */
export function readPlan(text: string): { readonly plan: Plan } | { readonly problem: string } {
  const reading = readProject(text);
  return "home" in reading ? { plan: onlyPlan(reading.home) } : reading;
}

/** A home of these plans, from the lowest to the highest, as s1, s2 and so on. The ground floor is the first one. */
export const homeWith = (plans: readonly Plan[], given: Partial<Home> = {}): Home => ({
  floors: plans.map((plan, i) => ({ id: `s${i + 1}`, ...USUAL_FLOOR, plan })),
  ground: "s1",
  ...given,
});

/** With a step through these points, attached to two walls or steps at its ends, or closed without any. */
export function withStep(plan: Plan, id: string, points: readonly (readonly [number, number])[], from?: string, to?: string): Plan {
  const host = (name: string): StepHost => (plan.steps.has(name) ? { step: name } : { wall: name });
  const ends = from === undefined ? { closed: true } : { closed: false, from: host(from), ...(to === undefined ? {} : { to: host(to) }) };
  return { ...plan, steps: new Map(plan.steps).set(id, { id, points: points.map(([x, y]) => ({ x, y })), ...ends }) };
}

/** With a height for the level around each of these points. */
export const withLevels = (plan: Plan, ...levels: readonly (readonly [x: number, y: number, height: number, ceiling?: number])[]): Plan => ({
  ...plan,
  levels: levels.map(([x, y, height, ceiling]) => ({ x, y, height, ...(ceiling === undefined ? {} : { ceiling }) })),
});
