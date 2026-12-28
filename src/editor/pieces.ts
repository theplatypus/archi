// Placing furniture, and which pieces are at a point. As in modes.ts, each preview is a dry run of the session.
import { PIECE_KINDS, type Piece, type PieceKind, type PieceSize, type Plan, type Point, type Session, type Transaction, boxOf, call, calledPiece, contains } from "../core";
import { type Refused, tryOut } from "./modes";
import { type PieceReach, landPiece } from "./piece-snapping";
import type { Guide } from "./snapping";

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

/** From the lowest top to the highest, so that what is drawn last is what is seen from above. */
export const fromLowest = (plan: Plan): Piece[] => [...plan.pieces.values()].sort((a, b) => a.aboveFloor + a.height - (b.aboveFloor + b.height));

/** The pieces under a point, the highest one first. */
export const piecesAt = (plan: Plan, at: Point): Piece[] => fromLowest(plan).reverse().filter((piece) => contains(boxOf(piece), at));
