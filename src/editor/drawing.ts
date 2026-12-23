// Drawing a wall between two points. Like every preview, the wall being drawn is a dry run of the session.
import { LIMITS, type Plan, type Point, type Session, type Transaction, type WallKind, call, distance } from "../core";
import { tryOut } from "./modes";
import { type Guide, type Target, landEnd } from "./snapping";

export interface Drawing {
  readonly kind: "drawing";
  readonly wallKind: WallKind;
  /** Where the wall starts, once it is placed. */
  readonly start?: Target;
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  /** Where a click would put an end. */
  readonly aim?: Target;
  /** The wall that a click would add. */
  readonly next?: { readonly wall: string; readonly preview: Plan; readonly transaction: Transaction };
  readonly guides: readonly Guide[];
  /** Why a click would add nothing. */
  readonly reason?: string;
}

/** Ready to place the start of a wall. */
export const startDrawing = (wallKind: WallKind): Drawing => ({ kind: "drawing", wallKind, guides: [] });

/** Shows what a click would do. `within` is the reach of snapping, and `touching` that of corners and walls. */
export function aimWall(session: Session, mode: Drawing, pointer: Point, reach: { within: number; touching: number }): Drawing {
  const { wallKind, start } = mode;
  const { position: aim, guides } = landEnd(session.plan, pointer, { ...reach, ...(start ? { from: start } : {}) });
  const aiming: Drawing = { kind: "drawing", wallKind, pointer, aim, guides, ...(start ? { start } : {}) };
  // Too close to the start to mean anything yet.
  if (!start || distance(start.at, aim.at) < LIMITS.wallLength.min) return aiming;
  const tried = tryOut(session, call("add-wall", { from: start.end, to: aim.end, kind: wallKind }));
  if (!tried.ok) return { ...aiming, reason: tried.reason };
  const { preview, transaction } = tried;
  const wall = [...preview.walls.keys()].find((id) => !session.plan.walls.has(id));
  return wall === undefined ? aiming : { ...aiming, next: { wall, preview, transaction } };
}
