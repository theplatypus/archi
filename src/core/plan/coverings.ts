// Which pieces are in front of an opening at the same height. Only a warning: neither the rules nor a command that changes
// the plan may ask for it. See "Coverings" in data-model.md of furniture.
import { formatLength } from "../units";
import { type Opening, type Piece, type Plan, cornerOf, directionOf, reach, wallOf } from "./model";
import { boxOf, overlap, startsSentence } from "./pieces";
import { aboveFloorOf, besideOpening, underPiece } from "./standing";
import { type Point, add, rightOf, scale } from "./vector";

/** Closer than this to the face of a wall, a piece stands against it. */
const AGAINST = 100;
/** Heights are typed in whole millimetres. */
const SAME = 0.01;

export interface Covering {
  readonly piece: string;
  readonly opening: string;
  readonly message: string;
}

const shareHeight = (piece: Piece, bottom: number, opening: Opening) =>
  bottom + piece.height > opening.bottom + SAME && bottom < opening.bottom + opening.height - SAME;

/** In front of an opening, on both sides of its wall. */
function zonesOf(plan: Plan, { wall: id, at, width }: Opening): readonly (readonly Point[])[] {
  const wall = wallOf(plan, id);
  const direction = directionOf(plan, wall);
  const start = cornerOf(plan, wall.start);
  const { left, right } = reach(wall);
  const on = (along: number, sideways: number) => add(start, add(scale(direction, along), scale(rightOf(direction), sideways)));
  const [from, to] = [at - width / 2, at + width / 2];
  return [
    [right, right + AGAINST],
    [-left - AGAINST, -left],
  ].map(([near = 0, far = 0]) => [on(from, near), on(to, near), on(to, far), on(from, far)]);
}

const known = new WeakMap<Plan, readonly Covering[]>();

export function coveringsIn(plan: Plan): readonly Covering[] {
  let found = known.get(plan);
  if (!found) {
    const pieces = [...plan.pieces.values()].map((piece) => ({ piece, box: boxOf(piece), stands: underPiece(plan, piece).height }));
    found = [...plan.openings.values()].flatMap((opening) => {
      const same = pieces.filter(({ piece, stands }) => shareHeight(piece, stands + piece.aboveFloor, opening));
      if (same.length === 0) return [];
      const zones = zonesOf(plan, opening);
      return same
        .filter(({ box }) => zones.some((zone) => overlap(box, zone)))
        .map(({ piece, stands }) => ({ piece: piece.id, opening: opening.id, message: whyCovers(piece, opening, stands - besideOpening(plan, opening).height, aboveFloorOf(plan, opening)) }));
    });
    known.set(plan, found);
  }
  return found;
}

/** Those that weren't there before a change. What is `gone` covers nothing any more, even if something else has its id now. */
export function newCoverings(before: Plan, after: Plan, gone: readonly string[] = []): readonly Covering[] {
  if (after === before) return [];
  const stayed = coveringsIn(before).filter(({ piece, opening }) => !gone.includes(piece) && !gone.includes(opening));
  const was = new Set(stayed.map(({ piece, opening }) => `${piece} ${opening}`));
  return coveringsIn(after).filter(({ piece, opening }) => !was.has(`${piece} ${opening}`));
}

/** As users type heights: that of a piece from the level under it, and that of a window from the highest one beside it. */
function whyCovers(piece: Piece, opening: Opening, higher: number, starts: number): string {
  const name = startsSentence(piece);
  if (opening.kind !== "window") return `${name} is in front of the ${opening.kind === "door" ? "door" : "opening"}`;
  // A French window, where heights explain nothing.
  if (starts <= 0 && piece.aboveFloor === 0) return `${name} is in front of the window`;
  const stands = Math.abs(higher) < SAME ? "" : ` and stands ${formatLength(Math.abs(higher))} cm ${higher > 0 ? "higher" : "lower"}`;
  if (piece.aboveFloor > 0 && piece.aboveFloor + higher >= starts) return `${name} is ${formatLength(piece.aboveFloor)} cm above the floor${stands}, the window goes up to ${formatLength(starts + opening.height)} cm`;
  const top = `${formatLength(piece.aboveFloor + piece.height)} cm high${piece.aboveFloor > 0 ? " at its top" : ""}`;
  return `${name} is ${top}${stands}, the window starts at ${formatLength(starts)} cm`;
}
