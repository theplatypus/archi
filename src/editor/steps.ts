// Drawing a step point after point, dragging its lines and points, and typing its distance to a wall. Like every preview, each is a dry run of the session.
import {
  type FloorStep,
  LIMITS,
  type Line,
  type Plan,
  type Point,
  type StepHost,
  REASONS,
  type FloorSession,
  type Transaction,
  add,
  call,
  cross,
  directionOfLine,
  distance,
  distanceToSegment,
  distanceToWall,
  dot,
  drawnProblem,
  levelAt,
  linesOf,
  partsOfStep,
  readLength,
  rightOf,
  scale,
  subtract,
  unit,
} from "../core";
import { NO_LENGTH, type Refused, TOO_LONG, asFarAs, toCentimetres, tryOut } from "./modes";
import { type Guide, type Landing, type StepPlace, type StepTarget, isAttached, landStep, landStepLine, landStepPoint, stepPointAt } from "./snapping";

export interface DrawingStep extends Partial<Refused> {
  readonly kind: "drawing-step";
  /** Those that are placed already. */
  readonly points: readonly StepTarget[];
  /** Length of the next line, typed in centimetres. The pointer then only gives the direction. */
  readonly typed: string;
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  /** Where the pointer lands. Missing after a point is placed, until the pointer moves again. */
  readonly landing?: Landing<StepTarget>;
  /** Where a click would put the next point. */
  readonly aim?: StepTarget;
  /** The step that a click would finish. */
  readonly next?: {
    readonly step: string;
    /** A point in the smaller of the levels that it makes, if it divides anything. */
    readonly level?: Point;
    readonly preview: Plan;
    readonly transaction: Transaction;
  };
  readonly guides: readonly Guide[];
}

/** Up to 10,000 cm, to the millimetre. As for a wall. */
const TYPED = /^\d{0,5}([.,]\d?)?$/;

const CLOSE_IT = "Go back to the start to close it";

export const startStep = (): DrawingStep => ({ kind: "drawing-step", points: [], typed: "", guides: [] });

interface Reach {
  readonly within: number;
  readonly touching: number;
}

/** Shows what a click would do. `within` is the reach of snapping, and `touching` that of walls, steps and its own start. */
export const aimStep = (session: FloorSession, mode: DrawingStep, pointer: Point, reach: Reach): DrawingStep =>
  lookAhead(session, { ...mode, pointer, landing: landStep(session.plan, pointer, mode.points, reach) });

export const typeStepLength = (session: FloorSession, mode: DrawingStep, typed: string): DrawingStep =>
  mode.points.length > 0 && TYPED.test(typed) ? lookAhead(session, { ...mode, typed }) : mode;

/** After a click that doesn't finish it: with one more point, or the same when nothing can be there. */
export function continueStep(mode: DrawingStep): DrawingStep {
  const { points, pointer, aim, next, reason } = mode;
  const last = points.at(-1);
  if (!aim || next || reason !== undefined || (last && !isLongEnough(last, aim))) return mode;
  return { ...startStep(), points: [...points, aim], ...(pointer ? { pointer } : {}) };
}

/** Under this, it is too close to the last point to mean anything yet. */
const isLongEnough = (from: StepTarget, to: StepTarget) => distance(from.at, to.at) >= LIMITS.wallLength.min - 1;

function lookAhead(session: FloorSession, { points, typed, pointer, landing }: DrawingStep): DrawingStep {
  const { plan } = session;
  const known: DrawingStep = { ...startStep(), points, typed, ...(pointer ? { pointer } : {}), ...(landing ? { landing } : {}) };
  const [first, last] = [points[0], points.at(-1)];
  const length = last ? readLength(typed) : undefined;
  if (length !== undefined && length < LIMITS.wallLength.min) return { ...known, reason: REASONS["too-short"] };
  if (length !== undefined && length > LIMITS.size.max) return { ...known, reason: TOO_LONG };
  if (!landing) return known;

  let { position: aim, guides } = landing;
  if (last && length !== undefined) {
    const towards = unit(subtract(aim.at, last.at));
    if (towards.x === 0 && towards.y === 0) return known;
    aim = stepPointAt(plan, last.at, add(last.at, scale(towards, length)), points);
    // What attracted the pointer along the line no longer decides anything.
    guides = guides.filter((guide) => guide.through === last.at);
  }
  const aiming: DrawingStep = { ...known, aim, guides };
  if (!first || !last) return isAttached(aim) || levelAt(plan, aim.at) ? aiming : { ...aiming, reason: REASONS["step-outside"] };
  if (!isLongEnough(last, aim)) return aiming;

  const isClosing = aim === first;
  if (!isClosing && !isAttached(aim)) {
    const problem = drawnProblem(plan, [...points, aim].map(({ at }) => at), hostOf(first.place));
    return problem ? { ...aiming, reason: REASONS[problem] } : aiming;
  }
  if (!isClosing && !isAttached(first)) return { ...aiming, reason: CLOSE_IT };
  const places = (isClosing ? points : [...points, aim]).map(({ place }) => place);
  const tried = tryOut(session, call("add-step", { points: places, closed: isClosing }));
  if (!tried.ok) return { ...aiming, ...tried.refused };
  const { preview, transaction, results } = tried;
  const step = [...preview.steps.keys()].find((id) => !plan.steps.has(id));
  const level = results[0]?.level;
  return step === undefined ? aiming : { ...aiming, next: { step, preview, transaction, ...(level ? { level } : {}) } };
}

const hostOf = (place: StepPlace): StepHost | undefined => ("wall" in place ? { wall: place.wall } : "step" in place ? { step: place.step } : undefined);

/** A line or a point of a step, from 0. */
export interface StepGrip {
  readonly kind: "step-line" | "step-point";
  readonly id: string;
  readonly at: number;
}

/** The selected step, and the line of it that its distances are about. */
export interface ChosenStep {
  readonly id: string;
  readonly line: number;
}

/** The selected step if it is still there, with a line that it has. */
export function stillChosen(plan: Plan, chosen: ChosenStep | undefined): ChosenStep | undefined {
  const step = plan.steps.get(chosen?.id ?? "");
  if (!step || !chosen) return undefined;
  const last = linesOf(step).length - 1;
  return chosen.line <= last ? chosen : { id: chosen.id, line: last };
}

export interface MovingStep extends Partial<Refused> {
  readonly kind: "moving-step";
  readonly grip: StepGrip;
  /** Where the drag began, and where the pointer is, in the plan. */
  readonly from: Point;
  readonly pointer: Point;
  /** Last accepted position. For a line, x is the distance to its right and y isn't used. */
  readonly position: Point;
  /** The line that the distances are about. It may be another one by its number, when a connecting line has come or gone. */
  readonly line: number;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
  readonly guides: readonly Guide[];
}

export function grabStep(plan: Plan, grip: StepGrip, at: Point, chosen: ChosenStep | undefined): MovingStep | undefined {
  const step = plan.steps.get(grip.id);
  const position = grip.kind === "step-line" ? { x: 0, y: 0 } : step?.points[grip.at];
  if (!step || !position || grip.at >= linesOf(step).length + (step.closed ? 0 : 1)) return undefined;
  const line = grip.kind === "step-line" ? grip.at : chosen?.id === grip.id ? chosen.line : Math.min(grip.at, linesOf(step).length - 1);
  return { kind: "moving-step", grip, from: at, pointer: at, position, line, preview: plan, guides: [] };
}

/** Moves the line or the point as close to the pointer as the plan allows. */
export function dragStep(session: FloorSession, mode: MovingStep, pointer: Point, reach: Reach): MovingStep {
  const { plan } = session;
  const { grip, from } = mode;
  const step = plan.steps.get(grip.id);
  const { reason: _reason, lock: _lock, ...rest } = mode;
  const held: MovingStep = { ...rest, pointer };
  if (!step) return held;
  const by = subtract(pointer, from);
  const settle = ({ position, preview, transaction }: { position: Point; preview: Plan; transaction: Transaction }, guides: readonly Guide[]): MovingStep => ({
    ...held,
    position,
    preview,
    transaction,
    line: grip.kind === "step-line" ? lineAfter(step, grip.at, position.x, preview.steps.get(grip.id)) : mode.line,
    guides,
  });

  if (grip.kind === "step-point") {
    const point = step.points[grip.at];
    if (!point) return held;
    const wanted = landStepPoint(plan, step, grip.at, add(point, by), reach);
    const attempt = (place: StepPlace, position: Point) => {
      const tried = tryOut(session, call("move-step-point", { step: grip.id, point: grip.at + 1, to: place }));
      return tried.ok ? { ...tried, position } : tried;
    };
    const { place, at } = wanted.position;
    const attached = isAttached(wanted.position) ? attempt(place, at) : undefined;
    if (attached?.ok) return settle(attached, wanted.guides);
    const { closest, refused } = asFarAs((position) => attempt({ x: position.x, y: position.y }, position), mode.position, at);
    return { ...(closest ? settle(closest, refused ? [] : wanted.guides) : { ...held, guides: [] }), ...refused };
  }

  const line = linesOf(step)[grip.at];
  if (!line) return held;
  const wanted = landStepLine(plan, step, grip.at, dot(by, rightOf(directionOfLine(line))), reach.within);
  const { closest, refused } = asFarAs(
    (position) => {
      const tried = tryOut(session, moveLine(grip.id, grip.at, position.x));
      return tried.ok ? { ...tried, position } : tried;
    },
    mode.position,
    { x: wanted.position, y: 0 },
  );
  return { ...(closest ? settle(closest, refused ? [] : wanted.guides) : { ...held, guides: [] }), ...refused };
}

const moveLine = (step: string, line: number, by: number) => call("move-step-line", { step, line: line + 1, distance: by });

/** The number of a line after it was moved sideways: the one in the same direction where its middle went. */
function lineAfter(before: FloorStep, index: number, by: number, after: FloorStep | undefined): number {
  const line = linesOf(before)[index];
  if (!line || !after) return index;
  const direction = directionOfLine(line);
  const middle = add(scale(add(line.start, line.end), 0.5), scale(rightOf(direction), by));
  const candidates = linesOf(after).flatMap((other, i) => (Math.abs(cross(directionOfLine(other), direction)) < 1e-6 ? [{ i, away: distanceToSegment(middle, other.start, other.end) }] : []));
  return candidates.sort((a, b) => a.away - b.away)[0]?.i ?? index;
}

/** As someone sees it who follows the points of the step. */
export type StepSide = "left" | "right";

export interface StepGap {
  readonly side: StepSide;
  /** On the line, and away from it. */
  readonly from: Point;
  readonly towards: Point;
  readonly length: number;
}

/** Less than this reads as 0 cm, and further away nobody asks. As for furniture. */
const SHOWN = { least: 5, most: 50_000 };

/** How far the walls are straight ahead of a place on a line, on both sides. */
export function gapsBeside(plan: Plan, line: Line, part: number): readonly StepGap[] {
  const from = add(line.start, scale(subtract(line.end, line.start), part));
  const right = rightOf(directionOfLine(line));
  return (["left", "right"] as const).flatMap((side) => {
    const towards = side === "right" ? right : scale(right, -1);
    const length = distanceToWall(plan, from, towards);
    return length === undefined || length < SHOWN.least || length > SHOWN.most ? [] : [{ side, from, towards, length }];
  });
}

/** Typing the distance between a line of a step and the nearest wall on one side. */
export interface StepSizing extends Partial<Refused> {
  readonly kind: "step-size";
  readonly step: string;
  readonly line: number;
  readonly side: StepSide;
  /** Where along the line it is measured, from 0 to 1. */
  readonly part: number;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

/** What is measured, by what the user clicked. */
export type StepSizeName = Pick<StepSizing, "side" | "part">;

export function gapOf(plan: Plan, { step: id, line: index, side, part }: Pick<StepSizing, "step" | "line" | "side" | "part">): StepGap | undefined {
  const step = plan.steps.get(id);
  const line = step && linesOf(step)[index];
  return line && gapsBeside(plan, line, part).find((gap) => gap.side === side);
}

export function openStepSize(plan: Plan, { id, line }: ChosenStep, { side, part }: StepSizeName): StepSizing | undefined {
  const named = { step: id, line, side, part };
  const gap = gapOf(plan, named);
  return gap && { kind: "step-size", ...named, text: toCentimetres(gap.length), preview: plan };
}

const NO_FIT = "No space: a wall is in the way";

export function typeStepSize(session: FloorSession, { step, line, side, part }: StepSizing, text: string): StepSizing {
  const { plan } = session;
  const open: StepSizing = { kind: "step-size", step, line, side, part, text, preview: plan };
  const gap = gapOf(plan, open);
  const length = readLength(text);
  if (!gap || length === undefined) return { ...open, reason: NO_LENGTH };
  if (length > LIMITS.size.max) return { ...open, reason: TOO_LONG };
  // What the field already said, as for a wall.
  if (length === Math.round(gap.length)) return open;
  const by = gap.length - length;
  const tried = tryOut(session, moveLine(step, line, side === "right" ? by : -by));
  if (!tried.ok) return { ...open, ...tried.refused };
  // It could be past another wall, and would then be at that distance from nothing.
  const is = distanceToWall(tried.preview, add(gap.from, scale(gap.towards, by)), gap.towards) ?? Infinity;
  return Math.abs(is - length) > 1 ? { ...open, reason: NO_FIT } : { ...open, preview: tried.preview, transaction: tried.transaction };
}

/** By how much one side of a line is lower than the other, where it is lower by most. Missing without a difference. */
export function lowerSideOf(plan: Plan, step: FloorStep, line?: number): { readonly side: StepSide; readonly by: number; readonly direction: Point } | undefined {
  const differences = partsOfStep(plan, step)
    .filter((part) => line === undefined || part.line === line)
    .map(({ left, right, ...ends }) => ({ by: left && right ? left.height - right.height : 0, direction: directionOfLine(ends) }));
  const [most] = differences.sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  return most && Math.abs(most.by) >= 0.5 ? { side: most.by > 0 ? "right" : "left", by: Math.abs(most.by), direction: most.direction } : undefined;
}
