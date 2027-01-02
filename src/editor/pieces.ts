// Placing, moving, turning, copying and stretching furniture, typing its sizes and settings, and which pieces are at a point. As in modes.ts,
// each preview is a dry run of the session.
import {
  type Call,
  LIMITS,
  PIECE_KINDS,
  type Piece,
  type PieceKind,
  type PieceSize,
  type Plan,
  type Point,
  type FloorSession,
  type Transaction,
  add,
  angleFacing,
  boxOf,
  call,
  calledPiece,
  contains,
  directionOf,
  directionsOf,
  distanceToWall,
  dot,
  nearestPlaceFor,
  normalAngle,
  overlap,
  readAngle,
  readLength,
  roomAround,
  scale,
  subtract,
  underPiece,
  wallOf,
  wallUnder,
} from "../core";
import { NO_LENGTH, type Refused, toCentimetres, tryOut } from "./modes";
import { type Typed, outside } from "./openings";
import { type PieceReach, landPiece } from "./piece-snapping";
import { type Guide, toStep, wallNear } from "./snapping";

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

/** For someone who looks at the plan with the back of the piece towards the top. */
export type PieceSide = "left" | "right" | "back" | "front";

/** What can be held on a piece: itself, its round handle, or the handle on one of its sides. */
export interface PieceGrip {
  readonly kind: "piece" | "turn" | `${PieceSide}-side`;
  readonly id: string;
}

/** Moving a piece, or turning it with its round handle. */
export interface MovingPiece extends Partial<Refused> {
  readonly kind: "moving-piece";
  readonly grip: { readonly kind: "piece" | "turn"; readonly id: string };
  /** Where the drag began, and where the pointer is, in the plan. */
  readonly from: Point;
  readonly pointer: Point;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
  readonly guides: readonly Guide[];
}

/** Moving one side of a piece. The opposite one stays. */
export interface Stretching extends Partial<Refused> {
  readonly kind: "stretching";
  readonly piece: string;
  readonly side: PieceSide;
  /** Where the drag began, and where the pointer is, in the plan. */
  readonly from: Point;
  readonly pointer: Point;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
}

/** Of a new piece, away from walls. */
const FIRST_ANGLE = 0;

export const startFurnishing = (pieceKind: PieceKind, size: PieceSize): Furnishing => ({ kind: "furnishing", pieceKind, size, angle: FIRST_ANGLE, guides: [] });

/** Shows what a click would add. */
export function aimPiece(session: FloorSession, { pieceKind, size, angle }: Furnishing, pointer: Point, reach: PieceReach): Furnishing {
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

const SIDES = { "left-side": "left", "right-side": "right", "back-side": "back", "front-side": "front" } as const;

export function grabPiece(plan: Plan, { kind, id }: PieceGrip, at: Point): MovingPiece | Stretching | undefined {
  if (!plan.pieces.has(id)) return undefined;
  const held = { from: at, pointer: at, preview: plan };
  if (kind === "piece" || kind === "turn") return { kind: "moving-piece", grip: { kind, id }, ...held, guides: [] };
  return { kind: "stretching", piece: id, side: SIDES[kind], ...held };
}

/** Follows the pointer. When that isn't possible, the piece stays as it was and a reason says why. */
export function dragPiece(session: FloorSession, mode: MovingPiece, pointer: Point, reach: PieceReach): MovingPiece {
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

const OPPOSITE = { left: "right", right: "left", back: "front", front: "back" } as const;

/** The middle of a side, the way out of the piece there, and which of its sizes changes with it. */
export function sideOf(piece: Piece, side: PieceSide): { readonly middle: Point; readonly out: Point; readonly size: "width" | "depth" } {
  const { across, front } = directionsOf(piece);
  const out = { left: scale(across, -1), right: across, back: scale(front, -1), front }[side];
  const size = side === "left" || side === "right" ? "width" : "depth";
  return { middle: add(piece, scale(out, piece[size] / 2)), out, size };
}

/** From the middle of a side straight ahead to the first wall. Missing when there is none. */
export function wallAhead(plan: Plan, piece: Piece, side: PieceSide): number | undefined {
  const { middle, out } = sideOf(piece, side);
  return distanceToWall(plan, middle, out);
}

/** The search by halves of where a wall stops a side, in millimetres. */
const PRECISION = 0.1;

/** Moves one side to whole centimetres of size, or right up to the wall that is in the way. */
export function stretch(session: FloorSession, { piece: id, side, from }: Stretching, pointer: Point): Stretching | undefined {
  const { plan } = session;
  const piece = plan.pieces.get(id);
  if (!piece) return undefined;
  const { out, size } = sideOf(piece, side);
  const { min, max } = LIMITS.piece;
  const attempt = (length: number) => tryOut(session, call("set-piece", { piece: id, [size]: length, keeps: OPPOSITE[side] }));
  const held: Stretching = { kind: "stretching", piece: id, side, from, pointer, preview: plan };
  const by = dot(subtract(pointer, from), out);
  let wanted = Math.max(min, Math.min(toStep(piece[size] + by), max));
  let tried = attempt(wanted);
  const isStopped = !tried.ok;
  if (isStopped) {
    let good = piece[size];
    while (wanted - good > PRECISION) {
      const middle = (good + wanted) / 2;
      if (attempt(middle).ok) good = middle;
      else wanted = middle;
    }
    // In whole millimetres, which also leaves out what a piece may be inside a wall.
    tried = attempt(Math.max(piece[size], Math.floor(good)));
  }
  const why = isStopped ? { reason: "A wall is in the way" } : {};
  return tried.ok ? { ...held, preview: tried.preview, transaction: labelled(tried.transaction, RESIZE), ...why } : { ...held, ...why };
}

/** Names in the history. */
const RESIZE = "Resize piece";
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

/** From the main height of the floor, with the level that it stands on. */
const bottomOf = (plan: Plan, piece: Piece): number => underPiece(plan, piece).height + piece.aboveFloor;

/** Whether neither is entirely above the other, as a wall cabinet is above a base cabinet. */
function isLevelWith(plan: Plan, a: Piece, b: Piece): boolean {
  const [one, other] = [bottomOf(plan, a), bottomOf(plan, b)];
  return one < other + b.height && other < one + a.height;
}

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
    return ![...plan.pieces.values()].some((other) => overlap(boxOf(copy), boxOf(other)) && isLevelWith(plan, copy, other));
  };
  const place = beside.find(isFree) ?? nearestPlaceFor(plan, piece, beside[0] ?? piece, { inRoom });
  if (!place) return undefined;
  const { id: _id, x: _x, y: _y, angle, ...same } = piece;
  return { commands: [call("place-piece", { ...same, place: { ...place, angle } })], origin: { kind: "user" }, label: COPY };
}

/** A size of a piece on the plan: its own, or the distance from one of its sides to the wall ahead. */
export type PiecePart = "width" | "depth" | PieceSide;

export interface PieceSizing extends Partial<Refused> {
  readonly kind: "piece-size";
  readonly piece: string;
  readonly part: PiecePart;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

function partOf(plan: Plan, id: string, part: PiecePart): number | undefined {
  const piece = plan.pieces.get(id);
  if (!piece) return undefined;
  return part === "width" || part === "depth" ? piece[part] : wallAhead(plan, piece, part);
}

export function openPieceSize(plan: Plan, piece: string, part: PiecePart): PieceSizing | undefined {
  const length = partOf(plan, piece, part);
  return length === undefined ? undefined : { kind: "piece-size", piece, part, text: toCentimetres(length), preview: plan };
}

export const typePieceSize = (session: FloorSession, { piece, part }: PieceSizing, text: string): PieceSizing => ({
  kind: "piece-size",
  piece,
  part,
  text,
  ...(part === "width" || part === "depth" ? tryLength(session, piece, part, text) : tryDistance(session, piece, part, text)),
});

/** What can be typed in the settings of a piece. */
export type PieceSetting = "name" | "width" | "depth" | "height" | "aboveFloor" | "angle";

export interface SettingPiece extends Partial<Refused> {
  readonly kind: "piece-setting";
  readonly piece: string;
  readonly setting: PieceSetting;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

export const typePieceSetting = (session: FloorSession, piece: string, setting: PieceSetting, text: string): SettingPiece => ({
  kind: "piece-setting",
  piece,
  setting,
  text,
  ...(setting === "name" ? tryName(session, piece, text) : setting === "angle" ? tryAngle(session, piece, text) : tryLength(session, piece, setting, text)),
});

/** The width and depth together, as one of the usual sizes. */
export const resizePiece = (session: FloorSession, piece: string, [width, depth]: PieceSize): Typed => tryFit(session, call("set-piece", { piece, width, depth }));

const NO_ANGLE = "Enter an angle in degrees";
const ANGLES = "From 0 to 359.9°";
const NO_FIT = "No space: a wall is in the way";

/** Only a wall can be in the way of a piece. */
function tryFit(session: FloorSession, command: Call, label?: string): Typed {
  const tried = tryOut(session, command);
  return tried.ok ? { preview: tried.preview, transaction: labelled(tried.transaction, label) } : { preview: session.plan, reason: NO_FIT };
}

const RANGES = { width: LIMITS.piece, depth: LIMITS.piece, height: LIMITS.pieceHeight, aboveFloor: LIMITS.aboveFloor } as const;

function tryLength(session: FloorSession, id: string, size: keyof typeof RANGES, text: string): Typed {
  const same = { preview: session.plan };
  const length = readLength(text);
  if (length === undefined) return { ...same, reason: NO_LENGTH };
  // What the field already said, as for a wall.
  if (length === Math.round(session.plan.pieces.get(id)?.[size] ?? Number.NaN)) return same;
  const reason = outside(RANGES[size], length);
  return reason ? { ...same, reason } : tryFit(session, call("set-piece", { piece: id, [size]: length }));
}

function tryDistance(session: FloorSession, id: string, side: PieceSide, text: string): Typed {
  const { plan } = session;
  const same = { preview: plan };
  const piece = plan.pieces.get(id);
  const was = partOf(plan, id, side);
  if (!piece || was === undefined) return same;
  const length = readLength(text);
  if (length === undefined) return { ...same, reason: NO_LENGTH };
  if (length === Math.round(was)) return same;
  const { x, y } = add(piece, scale(sideOf(piece, side).out, was - length));
  const typed = tryFit(session, call("move-piece", { piece: id, place: { x, y } }));
  // It could fit past another wall, and would then be at that distance from nothing.
  const is = partOf(typed.preview, id, side) ?? Infinity;
  return typed.reason === undefined && Math.abs(is - length) > 1 ? { ...same, reason: NO_FIT } : typed;
}

function tryAngle(session: FloorSession, id: string, text: string): Typed {
  const same = { preview: session.plan };
  const piece = session.plan.pieces.get(id);
  if (!piece) return same;
  const angle = readAngle(text);
  if (angle === undefined) return { ...same, reason: NO_ANGLE };
  if (angle >= 360) return { ...same, reason: ANGLES };
  if (toDegrees(angle) === toDegrees(piece.angle)) return same;
  return tryFit(session, call("move-piece", { piece: id, place: { x: piece.x, y: piece.y, angle } }), TURN);
}

const tryName = (session: FloorSession, id: string, name: string): Typed => tryFit(session, call("set-piece", { piece: id, name }));

/** As typed in a field, to a tenth. Almost a full turn reads as none. */
export const toDegrees = (angle: number): string => String((Math.round(angle * 10) / 10) % 360);

const byTop = (plan: Plan) => (a: Piece, b: Piece) => bottomOf(plan, a) + a.height - (bottomOf(plan, b) + b.height);

/** From the lowest top to the highest, so that what is drawn last is what is seen from above. */
export const fromLowest = (plan: Plan): Piece[] => [...plan.pieces.values()].sort(byTop(plan));

/** The pieces under a point, the highest one first. */
export const piecesAt = (plan: Plan, at: Point): Piece[] =>
  [...plan.pieces.values()].filter((piece) => contains(boxOf(piece), at)).sort(byTop(plan)).reverse();
