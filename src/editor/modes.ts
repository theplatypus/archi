// Dragging, splitting, typing a size or a thickness, and naming a room. Each preview is a dry run of the session from the current
// plan, so no error builds up during a drag, and letting go or applying sends the last accepted transaction for real.
import {
  type Answer,
  type Call,
  type Face,
  type InputOf,
  LIMITS,
  type Plan,
  type Point,
  REASONS,
  type FloorSession,
  type Transaction,
  add,
  call,
  computed,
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
import { type Guide, type Places, STEP, landCorner, landCut, landFreeEnd, landWall } from "./snapping";

export interface Grip {
  readonly kind: "wall" | "corner";
  readonly id: string;
}

export interface Dragging extends Partial<Refused> {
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
}

/** Why something isn't possible. In a mode, why it goes no further. */
export interface Refused {
  readonly reason: string;
  /** The locked wall that prevents it. */
  readonly lock?: string;
}

export function refusedBy(answer: Answer): Refused | undefined {
  if (answer.status === "accepted") return undefined;
  if (answer.status === "outdated" || answer.refusal.code !== "impossible") return { reason: "Not possible" };
  const { reason, wall, message } = answer.refusal;
  return { reason: message.replace(/\.$/, ""), ...(reason === "locked" && wall !== undefined ? { lock: wall } : {}) };
}

/** Asks the session what a command would give, without changing anything. */
export function tryOut(session: FloorSession, command: Call) {
  const transaction: Transaction = { commands: [command], origin: { kind: "user" } };
  const answer = session.run({ ...transaction, dryRun: true });
  if (answer.status === "accepted") return { ok: true, transaction, preview: answer.plan, results: answer.results } as const;
  return { ok: false, refused: refusedBy(answer) ?? { reason: "Not possible" } } as const;
}

/** The search by halves stops this close to the limit, before settling on a whole centimetre. */
const PRECISION = STEP / 4;

interface DragReach {
  readonly within: number;
  readonly touching: number;
  readonly elsewhere?: Places | undefined;
}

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
 * `touching` that of the corners and walls that a free end can join. `elsewhere` also attracts.
 */
export function drag(session: FloorSession, mode: Dragging, pointer: Point, reach: DragReach): Dragging {
  const wanted = land(session.plan, mode, pointer, reach);
  const attempt = (position: Point) => {
    const tried = tryOut(session, commandFor(mode.grip, position));
    return tried.ok ? { ...tried, position } : tried;
  };
  const { reason: _reason, lock: _lock, ...rest } = mode;
  const held: Dragging = { ...rest, pointer };

  if (wanted.join) {
    const { join, position, guides } = wanted;
    const tried = tryOut(session, call("attach-end", { corner: mode.grip.id, to: join }));
    const corner = "corner" in join ? join.corner : mode.grip.id;
    if (tried.ok) return { ...settled(held, { ...tried, position }), corner, guides };
  }
  const { closest, refused } = asFarAs(attempt, mode.position, wanted.position);
  return { ...(closest ? settled(held, closest) : held), guides: refused ? [] : wanted.guides, ...refused };
}

interface Accepted {
  readonly ok: true;
  readonly position: Point;
  readonly preview: Plan;
  readonly transaction: Transaction;
}

/** Goes from a possible position as close to the wanted one as attempts are accepted, and says why it goes no further. */
export function asFarAs(
  attempt: (position: Point) => Accepted | { readonly ok: false; readonly refused: Refused },
  from: Point,
  wanted: Point,
): { readonly closest: Accepted | undefined; readonly refused?: Refused } {
  const direct = attempt(wanted);
  if (direct.ok) return { closest: direct };
  let [good, bad] = [from, wanted];
  // Where the drag stops, and not under a pointer that is far beyond, where the plan may be impossible in other ways.
  let { refused } = direct;
  let closest: Accepted | undefined;
  while (distance(good, bad) > PRECISION) {
    const middle = scale(add(good, bad), 0.5);
    const tried = attempt(middle);
    if (tried.ok) [good, closest] = [middle, tried];
    else [bad, refused] = [middle, tried.refused];
  }
  // Stops on a whole centimetre when there is a possible one next to the limit.
  for (const position of closest ? wholeSteps(closest.position, bad) : []) {
    const even = attempt(position);
    if (even.ok) return { closest: even, refused };
  }
  return { closest, refused };
}

/** The same command keeps the preview, because the plan doesn't change during a drag. So what is held at its limit isn't drawn again at each movement. */
function settled(mode: Dragging, { position, transaction, preview }: Accepted): Dragging {
  const { kind, grip, from, pointer } = mode;
  const corner = grip.kind === "corner" ? { corner: grip.id } : {};
  const isSame = JSON.stringify(mode.transaction?.commands) === JSON.stringify(transaction.commands);
  return { kind, grip, from, pointer, position, preview: isSame ? mode.preview : preview, guides: [], ...corner, transaction };
}

function land(plan: Plan, { grip, from }: Dragging, pointer: Point, reach: DragReach): ReturnType<typeof landFreeEnd> {
  const by = subtract(pointer, from);
  if (grip.kind === "corner") {
    const to = add(cornerOf(plan, grip.id), by);
    return isFree(plan, grip.id) ? landFreeEnd(plan, grip.id, to, reach) : landCorner(plan, grip.id, to, reach.within, reach.elsewhere);
  }
  const sideways = dot(by, rightOf(directionOf(plan, wallOf(plan, grip.id))));
  const { position, guides } = landWall(plan, grip.id, sideways, reach.within, reach.elsewhere);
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

export interface Splitting extends Partial<Refused> {
  readonly kind: "splitting";
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  readonly cut?: Cut;
  readonly guides: readonly Guide[];
}

/** Shows what a click would cut. `wall` is the one under the pointer, if any. */
export function aimCut(session: FloorSession, wall: string | undefined, pointer: Point, within: number): Splitting {
  const aiming: Splitting = { kind: "splitting", pointer, guides: [] };
  if (wall === undefined || !session.plan.walls.has(wall)) return aiming;
  const { position, guides } = landCut(session.plan, wall, pointer, within);
  // Ends of walls reach a little further than their corners.
  if (position <= 0) return { ...aiming, reason: REASONS["too-short"] };
  const tried = tryOut(session, call("split-wall", { wall, distance: position }));
  if (!tried.ok) return { ...aiming, ...tried.refused };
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

/** The size with this name, inside a room or outside. */
export function faceOf(plan: Plan, size: SizeName): Face | undefined {
  const { rooms, outside } = computed(plan);
  return [...rooms.map((room) => room.faces), ...outside].flat().find((face) => isNamed(face, size));
}

type SetSize = InputOf<"set-size">;

export interface Choices {
  readonly text: string;
  readonly moves: SetSize["moves"];
  readonly keepAngles: boolean;
}

export interface Sizing extends Choices, Partial<Refused> {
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
}

export const NO_LENGTH = "Enter a length in centimetres";
export const TOO_LONG = `The longest size is ${formatLength(LIMITS.size.max)} cm`;

/** As typed in a field, to the millimetre. */
export const toCentimetres = (length: number) => String(Math.round(length) / 10);

/** The right or lower end of a size, which moves unless the user chooses otherwise. */
export const farEnd = ({ x, y }: Point): "from" | "to" => ((Math.abs(x) >= Math.abs(y) ? x > 0 : y > 0) ? "to" : "from");

export const openSize = (plan: Plan, { wall, side, from, to, length, direction }: Face, at: Point): Sizing => ({
  kind: "sizing",
  size: { wall, side, from, to },
  length,
  direction,
  at,
  text: toCentimetres(length),
  moves: farEnd(direction),
  keepAngles: true,
  preview: plan,
});

export function typeSize(session: FloorSession, mode: Sizing, choices: Partial<Choices>): Sizing {
  const { kind, size, length: was, direction, at, text, moves, keepAngles } = { ...mode, ...choices };
  const open = { kind, size, length: was, direction, at, text, moves, keepAngles, preview: session.plan };
  const length = readLength(text);
  if (length === undefined || length === 0) return { ...open, reason: NO_LENGTH };
  if (length > LIMITS.size.max) return { ...open, reason: TOO_LONG };
  // What the field already said. Without this, opening and applying could move a wall by a fraction of a millimetre.
  if (length === Math.round(was)) return open;
  const tried = tryOut(session, call("set-size", { ...size, length, moves, keepAngles }));
  return tried.ok ? { ...open, preview: tried.preview, transaction: tried.transaction } : { ...open, ...tried.refused };
}

/** Typing the thickness of a wall. */
export interface Thickening extends Partial<Refused> {
  readonly kind: "thickness";
  readonly wall: string;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
}

export function typeThickness(session: FloorSession, wall: string, text: string): Thickening {
  const open = { kind: "thickness", wall, text, preview: session.plan } as const;
  const { min, max } = LIMITS.thickness;
  const thickness = readLength(text);
  if (thickness === undefined) return { ...open, reason: "Enter a thickness in centimetres" };
  if (thickness < min || thickness > max) return { ...open, reason: `From ${formatLength(min)} to ${formatLength(max)} cm` };
  const tried = tryOut(session, call("set-thickness", { wall, thickness }));
  return tried.ok ? { ...open, preview: tried.preview, transaction: tried.transaction } : { ...open, ...tried.refused };
}
