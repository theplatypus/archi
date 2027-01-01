// Which pieces are in front of an opening at the same height. Only a warning: neither the rules nor a command that changes
// the plan may ask for it. See "Coverings" in data-model.md of furniture.
import { formatLength } from "../units";
import { type Opening, type Piece, type Plan, cornerOf, directionOf, reach, wallOf } from "./model";
import { boxOf, calledPiece, overlap } from "./pieces";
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

const bottomOf = (opening: Opening) => (opening.kind === "window" ? opening.aboveFloor : 0);

const shareHeight = (piece: Piece, opening: Opening) =>
  piece.aboveFloor + piece.height > bottomOf(opening) + SAME && piece.aboveFloor < bottomOf(opening) + opening.height - SAME;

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
    const pieces = [...plan.pieces.values()].map((piece) => ({ piece, box: boxOf(piece) }));
    found = [...plan.openings.values()].flatMap((opening) => {
      const same = pieces.filter(({ piece }) => shareHeight(piece, opening));
      if (same.length === 0) return [];
      const zones = zonesOf(plan, opening);
      return same
        .filter(({ box }) => zones.some((zone) => overlap(box, zone)))
        .map(({ piece }) => ({ piece: piece.id, opening: opening.id, message: whyCovers(piece, opening) }));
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

function whyCovers(piece: Piece, opening: Opening): string {
  const called = calledPiece(piece);
  const name = piece.name === undefined ? called.replace(/^t/, "T") : called;
  if (opening.kind !== "window") return `${name} is in front of the ${opening.kind === "door" ? "door" : "opening"}`;
  const { aboveFloor, height } = opening;
  // A French window, where heights explain nothing.
  if (aboveFloor === 0 && piece.aboveFloor === 0) return `${name} is in front of the window`;
  if (piece.aboveFloor >= aboveFloor) return `${name} is ${formatLength(piece.aboveFloor)} cm above the floor, the window goes up to ${formatLength(aboveFloor + height)} cm`;
  const top = `${formatLength(piece.aboveFloor + piece.height)} cm high${piece.aboveFloor > 0 ? " at its top" : ""}`;
  return `${name} is ${top}, the window starts at ${formatLength(aboveFloor)} cm`;
}
