// Pulling a piece of furniture along one line with an arrow: its width, its depth, or up. It gets how far the pointer has gone along that line, and knows
// nothing of 3D. See "Gesture: pulling a piece" in data-model.md of the 3D view.
import {
  type FloorSession,
  LIMITS,
  type Piece,
  type Plan,
  type Point,
  type Transaction,
  add,
  boxOf,
  call,
  calledPiece,
  ceilingAbove,
  directionsOf,
  distance,
  dot,
  endsOf,
  overlap,
  roomAround,
  scale,
  subtract,
  underPiece,
  wallOf,
  wallUnder,
} from "../core";
import { type Refused, tryOut } from "./modes";
import { linesAcross, placesAt } from "./piece-snapping";
import { type Guide, toStep } from "./snapping";

export type PullAxis = "width" | "depth" | "up";

export interface Pulling extends Partial<Refused> {
  readonly kind: "pulling-piece";
  readonly piece: string;
  readonly axis: PullAxis;
  /** How far the pointer has gone, towards the right, the front or the top of the piece. */
  readonly by: number;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
  /** The line on the floor that attracted it. */
  readonly guides: readonly Guide[];
  /** The height that attracted it, from the main one of the floor. */
  readonly level?: number;
}

export interface PullReach {
  /** Millimetres within which something attracts. 0 without snapping. */
  readonly within: number;
  /** Of the floor. */
  readonly ceiling: number;
}

/** The nearest possible place further than half its size and this from the pointer needs a reason, and the ceiling sooner. */
const TOO_FAR = 400;
const OVER = 250;
/** How far it looks for a place on each side, and in which steps. */
const SEARCHED = 100_000;
const STEP = 10;
/** A place closer than this to one that is right against a wall is that one. */
const TOUCHING = 1;
const PRECISION = 0.01;
/** Pieces and windows further away than this, past their sides, don't attract upwards. */
const NEAR_PIECE = 1_000;
const NEAR_WINDOW = 600;

export const startPulling = (plan: Plan, piece: string, axis: PullAxis): Pulling | undefined =>
  plan.pieces.has(piece) ? { kind: "pulling-piece", piece, axis, by: 0, preview: plan, guides: [] } : undefined;

/** Goes as far as the pointer, or to the nearest place on the line where it can be. */
export function pull(session: FloorSession, { piece: id, axis, preview, transaction }: Pulling, by: number, reach: PullReach): Pulling {
  const { plan } = session;
  const piece = plan.pieces.get(id);
  if (!piece) return { kind: "pulling-piece", piece: id, axis, by, preview, guides: [] };
  const held = { kind: "pulling-piece", piece: id, axis, by } as const;
  // Back where it began, also when that isn't on a whole centimetre.
  if (by === 0) return { ...held, preview: plan, guides: [] };
  const found = axis === "up" ? upwards(plan, piece, by, reach) : along(plan, piece, axis, by, reach.within);
  const stays: Pulling = { ...held, preview, ...(transaction && { transaction }), guides: [], reason: `No space here for ${calledPiece(piece)}` };
  if (!found) return stays;
  const { guides = [], level, reason } = found;
  const said = { guides, ...(level !== undefined && { level }), ...(reason !== undefined && { reason }) };
  const isSame = "place" in found ? distance(found.place, piece) < PRECISION : Math.abs(found.aboveFloor - piece.aboveFloor) < PRECISION;
  if (isSame) return { ...held, preview: plan, ...said };
  const command = "place" in found ? call("move-piece", { piece: id, place: found.place }) : call("set-piece", { piece: id, aboveFloor: found.aboveFloor });
  const tried = tryOut(session, command);
  return tried.ok ? { ...held, preview: tried.preview, transaction: { ...tried.transaction, label: "Move piece" }, ...said } : stays;
}

interface Said {
  readonly guides?: readonly Guide[];
  readonly level?: number;
  readonly reason?: string;
}

function along(plan: Plan, piece: Piece, axis: "width" | "depth", by: number, within: number): (Said & { readonly place: Point }) | undefined {
  const { across, front } = directionsOf(piece);
  const [way, other] = axis === "width" ? [across, front] : [front, across];
  const [half, reaches] = [piece[axis] / 2, piece[axis === "width" ? "depth" : "width"] / 2];
  const [start, off] = [dot(piece, way), dot(piece, other)];
  const isHoused = roomAround(plan, piece) !== undefined;
  const placeAt = (at: number): Point => add(piece, scale(way, at - start));
  const isFree = (at: number) => {
    const place = placeAt(at);
    return wallUnder(plan, { ...piece, ...place }) === undefined && (!isHoused || roomAround(plan, place) !== undefined);
  };
  const guideAt = (at: number): Guide => ({ through: add(scale(way, at), scale(other, off)), direction: other });

  const wanted = start + by;
  const nearest = placesAt(linesAcross(plan, piece.id, way, other, off, reaches), half).sort((a, b) => Math.abs(a.middle - wanted) - Math.abs(b.middle - wanted));
  const line = nearest.find(({ middle }) => Math.abs(middle - wanted) < within && isFree(middle));
  if (line) return { place: placeAt(line.middle), guides: [guideAt(line.at)] };
  // Far outside the home there is no place for something that is in a room, so the search begins at its edge.
  const ends = isHoused ? [...plan.corners.values()].map((corner) => dot(corner, way)) : [wanted];
  const step = toStep(Math.max(Math.min(...ends), Math.min(wanted, Math.max(...ends))) - half) + half;
  const whyNot = (at: number) => Math.abs(at - wanted) > half + TOO_FAR && { reason: `No space here for ${calledPiece(piece)}` };
  if (isFree(step)) return { place: placeAt(step), ...whyNot(step) };

  // Right against a wall is exact. Against one that is at an angle, it is found by halves.
  const against = nearest.find(({ middle }) => isFree(middle))?.middle;
  const far = Math.min(SEARCHED, ...[start, against].flatMap((at) => (at === undefined ? [] : [Math.abs(at - step)])));
  const spots = [1, -1].flatMap((side) => {
    for (let gone = STEP; gone < far; gone += STEP) {
      if (!isFree(step + side * gone)) continue;
      let [blocked, free] = [gone - STEP, gone];
      while (free - blocked > PRECISION) {
        const middle = (blocked + free) / 2;
        if (isFree(step + side * middle)) free = middle;
        else blocked = middle;
      }
      return [step + side * free];
    }
    return [];
  });
  const [spot] = spots.concat(isFree(start) ? [start] : []).sort((a, b) => Math.abs(a - step) - Math.abs(b - step));
  const isAgainst = against !== undefined && (spot === undefined || Math.abs(against - step) < Math.abs(spot - step) + TOUCHING);
  const at = isAgainst ? against : spot;
  if (at === undefined) return undefined;
  return { place: placeAt(at), ...whyNot(at) };
}

/** Between what it stands on and the ceiling. One that is too tall already only goes down. */
function upwards(plan: Plan, piece: Piece, by: number, { within, ceiling }: PullReach): Said & { readonly aboveFloor: number } {
  const { height: floor, levels } = underPiece(plan, piece);
  const lowest = levels.length === 0 ? ceiling : Math.min(...levels.map((level) => ceilingAbove(level, ceiling)));
  const highest = Math.min(LIMITS.aboveFloor.max, Math.max(piece.aboveFloor, lowest - floor - piece.height));
  const wanted = piece.aboveFloor + by;
  /** Each with the height of its line. */
  const lines = [{ to: 0, level: floor }, { to: lowest - floor - piece.height, level: lowest }, ...linesBeside(plan, piece, floor)];
  const [line] = lines
    .filter(({ to }) => to >= 0 && to <= highest && Math.abs(to - wanted) < within)
    .sort((a, b) => Math.abs(a.to - wanted) - Math.abs(b.to - wanted));
  const aboveFloor = line?.to ?? Math.max(0, Math.min(toStep(wanted), highest));
  return { aboveFloor, ...(line && { level: line.level }), ...(wanted > highest + OVER && { reason: "The ceiling is in the way" }) };
}

/** The tops and bottoms of pieces nearby, and the bottoms of windows. */
function linesBeside(plan: Plan, piece: Piece, floor: number): { readonly to: number; readonly level: number }[] {
  const pieces = [...plan.pieces.values()].filter((other) => other.id !== piece.id && distance(other, piece) < (other.width + piece.width) / 2 + NEAR_PIECE);
  const windows = [...plan.openings.values()].filter((opening) => {
    if (opening.kind !== "window") return false;
    const [start, end] = endsOf(plan, wallOf(plan, opening.wall));
    const middle = add(start, scale(subtract(end, start), opening.at / distance(start, end)));
    return distance(middle, piece) < (opening.width + piece.width) / 2 + NEAR_WINDOW;
  });
  const under = (level: number) => ({ to: level - floor - piece.height, level });
  const over = (level: number) => ({ to: level - floor, level });
  return [
    ...pieces.flatMap((other) => {
      const bottom = underPiece(plan, other).height + other.aboveFloor;
      const top = bottom + other.height;
      return [
        under(top),
        ...(other.aboveFloor > 0 ? [over(bottom), under(bottom)] : []),
        // On top of what is under it.
        ...(overlap(boxOf(other), boxOf(piece)) ? [over(top)] : []),
      ];
    }),
    ...windows.map(({ bottom }) => under(bottom)),
  ];
}
