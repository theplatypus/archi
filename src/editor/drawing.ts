// Drawing wall after wall. Like every preview, the wall being drawn is a dry run of the session.
import {
  LIMITS,
  type Plan,
  type Point,
  REASONS,
  THICKNESS,
  type FloorSession,
  type Transaction,
  type WallKind,
  add,
  call,
  cornerOf,
  distance,
  readLength,
  scale,
  subtract,
  unit,
  wallOf,
} from "../core";
import { type Refused, TOO_LONG, tryOut } from "./modes";
import { type Guide, type Landing, type Places, type Target, endAt, landEnd } from "./snapping";

export interface Drawing extends Partial<Refused> {
  readonly kind: "drawing";
  readonly wallKind: WallKind;
  /** Where the wall starts, once it is placed. */
  readonly start?: Target;
  /** Length typed in centimetres. The pointer then only gives the direction. */
  readonly typed: string;
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  /** Where the pointer lands. Missing after a wall is placed, until the pointer moves again. */
  readonly landing?: Landing<Target>;
  /** Where a click would put an end. */
  readonly aim?: Target;
  /** The wall that a click would add. */
  readonly next?: { readonly wall: string; readonly preview: Plan; readonly transaction: Transaction };
  readonly guides: readonly Guide[];
}

/** Up to 10,000 cm, to the millimetre. */
const TYPED = /^\d{0,5}([.,]\d?)?$/;

/** Ready to place the start of a wall. */
export const startDrawing = (wallKind: WallKind): Drawing => ({ kind: "drawing", wallKind, typed: "", guides: [] });

/** Shows what a click would do. `within` is the reach of snapping, and `touching` that of corners and walls. `elsewhere` also attracts. */
export function aimWall(session: FloorSession, mode: Drawing, pointer: Point, reach: { within: number; touching: number; elsewhere?: Places | undefined }): Drawing {
  const landing = landEnd(session.plan, pointer, { ...reach, thickness: THICKNESS[mode.wallKind], ...(mode.start ? { from: mode.start } : {}) });
  return lookAhead(session, { ...mode, pointer, landing });
}

/** Adds to the typed length, or corrects it. Anything that can't become a length is ignored. */
export const typeLength = (session: FloorSession, mode: Drawing, typed: string): Drawing =>
  mode.start && TYPED.test(typed) ? lookAhead(session, { ...mode, typed }) : mode;

/** Goes on from the end of the wall that was just added, or from nothing when it joined a corner or a wall. */
export function continueDrawing(plan: Plan, { wallKind, pointer, aim, next }: Drawing): Drawing {
  const ready: Drawing = { ...startDrawing(wallKind), ...(pointer ? { pointer } : {}) };
  if (!next || !aim || !("x" in aim.end)) return ready;
  const corner = cornerOf(plan, wallOf(plan, next.wall).end);
  return { ...ready, start: { end: { corner: corner.id }, at: corner } };
}

function lookAhead(session: FloorSession, { wallKind, start, typed, pointer, landing }: Drawing): Drawing {
  const known: Drawing = {
    ...startDrawing(wallKind),
    typed,
    ...(start ? { start } : {}),
    ...(pointer ? { pointer } : {}),
    ...(landing ? { landing } : {}),
  };
  const length = start ? readLength(typed) : undefined;
  if (length !== undefined && length < LIMITS.wallLength.min) return { ...known, reason: REASONS["too-short"] };
  if (length !== undefined && length > LIMITS.size.max) return { ...known, reason: TOO_LONG };
  if (!landing) return known;

  let { position: aim, guides } = landing;
  if (start && length !== undefined) {
    const towards = unit(subtract(aim.at, start.at));
    if (towards.x === 0 && towards.y === 0) return known;
    aim = endAt(session.plan, add(start.at, scale(towards, length)), start);
    // What attracted the pointer along the wall no longer decides anything.
    guides = guides.filter((guide) => guide.through === start.at);
  }
  const aiming: Drawing = { ...known, aim, guides };
  // Too close to the start to mean anything yet.
  if (!start || distance(start.at, aim.at) < LIMITS.wallLength.min - 1) return aiming;
  const tried = tryOut(session, call("add-wall", { from: start.end, to: aim.end, kind: wallKind }));
  if (!tried.ok) return { ...aiming, ...tried.refused };
  const { preview, transaction } = tried;
  const wall = [...preview.walls.keys()].find((id) => !session.plan.walls.has(id));
  return wall === undefined ? aiming : { ...aiming, next: { wall, preview, transaction } };
}
