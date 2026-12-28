// Placing, moving, turning and copying furniture, and which pieces are at a point. As in modes.ts, each preview is a dry run of the session.
import {
  PIECE_KINDS,
  type Piece,
  type PieceKind,
  type PieceSize,
  type Plan,
  type Point,
  type Session,
  type Transaction,
  add,
  angleFacing,
  boxOf,
  call,
  calledPiece,
  contains,
  directionOf,
  directionsOf,
  nearestPlaceFor,
  normalAngle,
  overlap,
  roomAround,
  scale,
  subtract,
  wallOf,
  wallUnder,
} from "../core";
import { type Refused, tryOut } from "./modes";
import { type PieceReach, landPiece } from "./piece-snapping";
import { type Guide, wallNear } from "./snapping";

export interface Furnishing extends Partial<Refused> {
  readonly kind: "furnishing";
  readonly pieceKind: PieceKind;
  readonly size: PieceSize;
  /** The one it had last, which it keeps in a corner. */
  readonly angle: number;
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  /** What a click would add. */
  readonly place?: { readonly piece: string; readonly preview: Plan; readonly transaction: Transaction };
  readonly guides: readonly Guide[];
}

/** What can be held on a piece: itself, or its round handle. */
export interface PieceGrip {
  readonly kind: "piece" | "turn";
  readonly id: string;
}

/** Moving a piece, or turning it with its round handle. */
export interface MovingPiece extends Partial<Refused> {
  readonly kind: "moving-piece";
  readonly grip: PieceGrip;
  /** Where the drag began, and where the pointer is, in the plan. */
  readonly from: Point;
  readonly pointer: Point;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
  readonly guides: readonly Guide[];
}

/** Of a new piece, away from walls. */
const FIRST_ANGLE = 0;

export const startFurnishing = (pieceKind: PieceKind, size: PieceSize): Furnishing => ({ kind: "furnishing", pieceKind, size, angle: FIRST_ANGLE, guides: [] });

/** Shows what a click would add. */
export function aimPiece(session: Session, { pieceKind, size, angle }: Furnishing, pointer: Point, reach: PieceReach): Furnishing {
  const aiming: Furnishing = { ...startFurnishing(pieceKind, size), angle, pointer };
  const [width, depth] = size;
  const { height, aboveFloor } = PIECE_KINDS[pieceKind];
  const piece: Piece = { id: "", kind: pieceKind, ...pointer, angle, width, depth, height, aboveFloor };
  const landing = landPiece(session.plan, piece, pointer, FIRST_ANGLE, reach);
  if (!landing) return { ...aiming, reason: `No space here for ${calledPiece(piece)}` };
  const { place, guides } = landing;
  const tried = tryOut(session, call("place-piece", { kind: pieceKind, place, width, depth }));
  if (!tried.ok) return { ...aiming, ...tried.refused };
  const { preview, transaction } = tried;
  const added = [...preview.pieces.keys()].find((id) => !session.plan.pieces.has(id));
  return added === undefined ? aiming : { ...aiming, angle: place.angle, guides, place: { piece: added, preview, transaction } };
}

export const grabPiece = (plan: Plan, grip: PieceGrip, at: Point): MovingPiece | undefined =>
  plan.pieces.has(grip.id) ? { kind: "moving-piece", grip, from: at, pointer: at, preview: plan, guides: [] } : undefined;

/** Follows the pointer. When that isn't possible, the piece stays as it was and a reason says why. */
export function dragPiece(session: Session, mode: MovingPiece, pointer: Point, reach: PieceReach): MovingPiece {
  const { grip, from, preview, transaction } = mode;
  const { plan } = session;
  const [piece, shown] = [plan.pieces.get(grip.id), preview.pieces.get(grip.id)];
  if (!piece || !shown) return mode;
  const held: MovingPiece = { kind: "moving-piece", grip, from, pointer, preview, ...(transaction ? { transaction } : {}), guides: [] };
  const landing =
    grip.kind === "turn"
      ? { place: { x: piece.x, y: piece.y, angle: turnedBy(plan, piece, from, pointer, reach) }, guides: [] }
      : landPiece(plan, { ...piece, angle: shown.angle }, add(piece, subtract(pointer, from)), piece.angle, reach);
  const refused: MovingPiece = { ...held, reason: grip.kind === "turn" ? "No space to turn here" : `No space here for ${calledPiece(piece)}` };
  if (!landing) return refused;
  const tried = tryOut(session, call("move-piece", { piece: piece.id, place: landing.place }));
  if (!tried.ok) return refused;
  return { ...held, preview: tried.preview, transaction: labelled(tried.transaction, grip.kind === "turn" ? TURN : undefined), guides: landing.guides };
}

/** Names in the history. */
const TURN = "Turn piece";
const COPY = "Copy piece";
const labelled = (transaction: Transaction, label: string | undefined): Transaction => (label === undefined ? transaction : { ...transaction, label });

/** Degrees between the angles that attract the round handle, and how close it has to be to one of them. */
const TURN_STEP = 15;
const TURN_REACH = 5;

/** Turns as much as the pointer has turned around its middle, to a whole degree or to an angle that attracts. */
function turnedBy(plan: Plan, piece: Piece, from: Point, pointer: Point, { turning }: PieceReach): number {
  const wanted = piece.angle + angleFacing(subtract(pointer, piece)) - angleFacing(subtract(from, piece));
  if (turning === 0) return normalAngle(Math.round(wanted));
  const wall = wallNear(plan, piece, Infinity)?.wall;
  const along = wall === undefined ? 0 : angleFacing(directionOf(plan, wallOf(plan, wall)));
  const steps = Array.from({ length: 360 / TURN_STEP }, (_, i) => i * TURN_STEP);
  let [best, least] = [Math.round(wanted), TURN_REACH];
  for (const angle of [0, 90, 180, 270].map((quarter) => along + quarter).concat(steps)) {
    const away = Math.abs(normalAngle(angle - wanted + 180) - 180);
    if (away < least) [best, least] = [angle, away];
  }
  return normalAngle(best);
}

/** A quarter turn to the right, moved aside if a wall is in the way. Missing when there is no space at all. */
export function quarterTurn(plan: Plan, piece: Piece): Transaction | undefined {
  const turned = { ...piece, angle: normalAngle(piece.angle + 90) };
  const place = nearestPlaceFor(plan, turned, piece, { inRoom: roomAround(plan, piece) !== undefined });
  return place && { commands: [call("move-piece", { piece: piece.id, place: { ...place, angle: turned.angle } })], origin: { kind: "user" }, label: TURN };
}

/** How many places away, on each side, a copy looks for a free one. */
const COPY_REACH = 6;

/** Whether neither is entirely above the other, as a wall cabinet is above a base cabinet. */
const isLevelWith = (a: Piece, b: Piece) => a.aboveFloor < b.aboveFloor + b.height && b.aboveFloor < a.aboveFloor + a.height;

/** The same piece on the nearest side of the original with no wall and no piece at its height, or else at the nearest possible place. */
export function copyOf(plan: Plan, piece: Piece): Transaction | undefined {
  const { across, front } = directionsOf(piece);
  const inRoom = roomAround(plan, piece) !== undefined;
  const beside = Array.from({ length: COPY_REACH }, (_, i) => i + 1).flatMap((times) =>
    [scale(across, piece.width), scale(across, -piece.width), scale(front, piece.depth), scale(front, -piece.depth)].map((step) => add(piece, scale(step, times))),
  );
  const isFree = (at: Point) => {
    const copy = { ...piece, ...at };
    if (wallUnder(plan, copy) !== undefined || (inRoom && !roomAround(plan, at))) return false;
    return ![...plan.pieces.values()].some((other) => isLevelWith(piece, other) && overlap(boxOf(copy), boxOf(other)));
  };
  const place = beside.find(isFree) ?? nearestPlaceFor(plan, piece, beside[0] ?? piece, { inRoom });
  if (!place) return undefined;
  const { id: _id, x: _x, y: _y, angle, ...same } = piece;
  return { commands: [call("place-piece", { ...same, place: { ...place, angle } })], origin: { kind: "user" }, label: COPY };
}

const byTop = (a: Piece, b: Piece) => a.aboveFloor + a.height - (b.aboveFloor + b.height);

/** From the lowest top to the highest, so that what is drawn last is what is seen from above. */
export const fromLowest = (plan: Plan): Piece[] => [...plan.pieces.values()].sort(byTop);

/** The pieces under a point, the highest one first. */
export const piecesAt = (plan: Plan, at: Point): Piece[] =>
  [...plan.pieces.values()].filter((piece) => contains(boxOf(piece), at)).sort(byTop).reverse();
