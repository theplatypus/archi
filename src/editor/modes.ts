// Dragging, splitting, typing a size, and naming a room. Each preview is a dry run of the session from the current
// plan, so no error builds up during a drag, and letting go or applying sends the last accepted transaction for real.
import {
  type Call,
  type Face,
  type InputOf,
  LIMITS,
  type Plan,
  type Point,
  REASONS,
  type Session,
  type Transaction,
  add,
  call,
  cornerOf,
  directionOf,
  distance,
  dot,
  formatLength,
  isFree,
  readLength,
  rightOf,
  scale,
  subtract,
  wallOf,
} from "../core";
import { type Guide, STEP, landCorner, landCut, landFreeEnd, landWall } from "./snapping";

export interface Grip {
  readonly kind: "wall" | "corner";
  readonly id: string;
}

export interface Dragging {
  readonly kind: "dragging";
  readonly grip: Grip;
  /** Where the drag began, and where the pointer is, in the plan. */
  readonly from: Point;
  readonly pointer: Point;
  /** Last accepted position. For a wall, x is the distance to its right and y isn't used. */
  readonly position: Point;
  /** The corner that is held. Another one once a free end has joined it. */
  readonly corner?: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
  readonly guides: readonly Guide[];
  /** Why the plan doesn't follow the pointer any further. */
  readonly reason?: string;
}

/** Asks the session what a command would give, without changing anything. */
export function tryOut(session: Session, command: Call) {
  const transaction: Transaction = { commands: [command], origin: { kind: "user" } };
  const answer = session.run({ ...transaction, dryRun: true });
  if (answer.status === "accepted") return { ok: true, transaction, preview: answer.plan } as const;
  const refusal = answer.status === "refused" ? answer.refusal : undefined;
  return { ok: false, reason: refusal?.code === "impossible" ? REASONS[refusal.reason] : "Not possible" } as const;
}

/** The search by halves stops this close to the limit, before settling on a whole centimetre. */
const PRECISION = STEP / 4;

export const grab = (plan: Plan, grip: Grip, at: Point): Dragging => ({
  kind: "dragging",
  grip,
  from: at,
  pointer: at,
  position: grip.kind === "wall" ? { x: 0, y: 0 } : cornerOf(plan, grip.id),
  ...(grip.kind === "corner" ? { corner: grip.id } : {}),
  preview: plan,
  guides: [],
});

/**
 * Moves what is held as close to the pointer as the plan allows. `within` is the reach of snapping, 0 for none, and
 * `touching` that of the corners and walls that a free end can join.
 */
export function drag(session: Session, mode: Dragging, pointer: Point, reach: { within: number; touching: number }): Dragging {
  const wanted = land(session.plan, mode, pointer, reach);
  const attempt = (position: Point) => {
    const tried = tryOut(session, commandFor(mode.grip, position));
    return tried.ok ? { ...tried, position } : tried;
  };
  const held = { ...mode, pointer };

  if (wanted.join) {
    const { join, position, guides } = wanted;
    const tried = tryOut(session, call("attach-end", { corner: mode.grip.id, to: join }));
    const corner = "corner" in join ? join.corner : mode.grip.id;
    if (tried.ok) return { ...settled(held, { ...tried, position }), corner, guides };
  }
  const direct = attempt(wanted.position);
  if (direct.ok) return { ...settled(held, direct), guides: wanted.guides };

  let good = mode.position;
  let bad = wanted.position;
  let closest: Extract<ReturnType<typeof attempt>, { ok: true }> | undefined;
  while (distance(good, bad) > PRECISION) {
    const middle = scale(add(good, bad), 0.5);
    const tried = attempt(middle);
    if (tried.ok) [good, closest] = [middle, tried];
    else bad = middle;
  }
  // Stops on a whole centimetre when there is a possible one next to the limit.
  for (const position of closest ? wholeSteps(closest.position, bad) : []) {
    const even = attempt(position);
    if (even.ok) {
      closest = even;
      break;
    }
  }
  return { ...(closest ? settled(held, closest) : held), guides: [], reason: direct.reason };
}

function settled(mode: Dragging, { position, transaction, preview }: Pick<Dragging, "position" | "preview" | "transaction">): Dragging {
  const { kind, grip, from, pointer } = mode;
  const corner = grip.kind === "corner" ? { corner: grip.id } : {};
  return { kind, grip, from, pointer, position, preview, guides: [], ...corner, ...(transaction ? { transaction } : {}) };
}

function land(plan: Plan, { grip, from }: Dragging, pointer: Point, reach: { within: number; touching: number }): ReturnType<typeof landFreeEnd> {
  const by = subtract(pointer, from);
  if (grip.kind === "corner") {
    const to = add(cornerOf(plan, grip.id), by);
    return isFree(plan, grip.id) ? landFreeEnd(plan, grip.id, to, reach) : landCorner(plan, grip.id, to, reach.within);
  }
  const sideways = dot(by, rightOf(directionOf(plan, wallOf(plan, grip.id))));
  const { position, guides } = landWall(plan, grip.id, sideways, reach.within);
  return { position: { x: position, y: 0 }, guides };
}

const commandFor = (grip: Grip, { x, y }: Point): Call =>
  grip.kind === "wall" ? call("move-wall", { wall: grip.id, distance: x }) : call("move-corner", { corner: grip.id, x, y });

/** The whole centimetres just after and just before a position, on the way to another. */
function wholeSteps(position: Point, towards: Point): readonly Point[] {
  const step = (value: number, up: boolean) => (up ? Math.ceil(value / STEP) : Math.floor(value / STEP)) * STEP;
  const [right, down] = [towards.x > position.x, towards.y > position.y];
  return [
    { x: step(position.x, right), y: step(position.y, down) },
    { x: step(position.x, !right), y: step(position.y, !down) },
  ];
}

/** The place where a wall would be cut. */
export interface Cut {
  readonly wall: string;
  readonly newWall: string;
  readonly corner: string;
  /** The plan with the wall cut. */
  readonly preview: Plan;
  readonly transaction: Transaction;
}

export interface Splitting {
  readonly kind: "splitting";
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  readonly cut?: Cut;
  readonly guides: readonly Guide[];
  /** Why the wall under the pointer can't be cut there. */
  readonly reason?: string;
}

/** Shows what a click would cut. `wall` is the one under the pointer, if any. */
export function aimCut(session: Session, wall: string | undefined, pointer: Point, within: number): Splitting {
  const aiming: Splitting = { kind: "splitting", pointer, guides: [] };
  if (wall === undefined || !session.plan.walls.has(wall)) return aiming;
  const { position, guides } = landCut(session.plan, wall, pointer, within);
  // Ends of walls reach a little further than their corners.
  if (position <= 0) return { ...aiming, reason: REASONS["too-short"] };
  const tried = tryOut(session, call("split-wall", { wall, distance: position }));
  if (!tried.ok) return { ...aiming, reason: tried.reason };
  const { preview, transaction } = tried;
  const isNew = (known: ReadonlyMap<string, unknown>) => (id: string) => !known.has(id);
  const newWall = [...preview.walls.keys()].find(isNew(session.plan.walls));
  const corner = [...preview.corners.keys()].find(isNew(session.plan.corners));
  if (newWall === undefined || corner === undefined) return aiming;
  return { ...aiming, guides, cut: { wall, newWall, corner, preview, transaction } };
}

/** Typing the name of a room. */
export interface Naming {
  readonly kind: "naming";
  /** Where the name is, in the plan. Always inside its room. */
  readonly at: Point;
  readonly text: string;
}

/** Names one size, as commands do. */
export type SizeName = Pick<Face, "wall" | "side" | "from" | "to">;

export const isNamed = (face: Face, { wall, side, from, to }: SizeName): boolean =>
  face.wall === wall && face.side === side && face.from === from && face.to === to;

type SetSize = InputOf<"set-size">;

export interface Choices {
  readonly text: string;
  readonly moves: SetSize["moves"];
  readonly keepAngles: boolean;
}

export interface Sizing extends Choices {
  readonly kind: "sizing";
  readonly size: SizeName;
  /** Before typing. */
  readonly length: number;
  readonly direction: Point;
  /** Where the size was clicked, in the plan. */
  readonly at: Point;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
  /** Why the length can't be applied. */
  readonly reason?: string;
}

export const TOO_LONG = `The longest size is ${formatLength(LIMITS.size.max)} cm`;

/** Centimetres, to the millimetre. */
const toText = (length: number) => String(Math.round(length) / 10);

/** The right or lower end of a size, which moves unless the user chooses otherwise. */
export const farEnd = ({ x, y }: Point): "from" | "to" => ((Math.abs(x) >= Math.abs(y) ? x > 0 : y > 0) ? "to" : "from");

export const openSize = (plan: Plan, { wall, side, from, to, length, direction }: Face, at: Point): Sizing => ({
  kind: "sizing",
  size: { wall, side, from, to },
  length,
  direction,
  at,
  text: toText(length),
  moves: farEnd(direction),
  keepAngles: true,
  preview: plan,
});

export function typeSize(session: Session, mode: Sizing, choices: Partial<Choices>): Sizing {
  const { kind, size, length: was, direction, at, text, moves, keepAngles } = { ...mode, ...choices };
  const open = { kind, size, length: was, direction, at, text, moves, keepAngles, preview: session.plan };
  const length = readLength(text);
  if (length === undefined || length === 0) return { ...open, reason: "Enter a length in centimetres" };
  if (length > LIMITS.size.max) return { ...open, reason: TOO_LONG };
  // What the field already said. Without this, opening and applying could move a wall by a fraction of a millimetre.
  if (length === Math.round(was)) return open;
  const tried = tryOut(session, call("set-size", { ...size, length, moves, keepAngles }));
  return tried.ok ? { ...open, preview: tried.preview, transaction: tried.transaction } : { ...open, reason: tried.reason };
}
