// Where what follows the selection goes on screen.
import { type Opening, type Piece, type Plan, type Point, type Side, add, boxOf, scale } from "../../core";
import { doorReach, placesOn, sizesSide } from "../../editor/openings";
import { type Size, type View, toScreen } from "../../editor/view";
import { marksEnd } from "../canvas/OpeningMarks";

/** Of a toolbar that follows the selection. */
export const HEIGHT = 44;
/** Kept clear for the bars and the edge of the workspace. */
const EDGE = { top: 70, right: 12, bottom: 72 };

/** The place nearest to the wanted one that covers neither the bars nor an open panel. */
export const keepInside = ({ x, y }: Point, width: number, workspace: Size, leftEdge: number, height = HEIGHT): Point => ({
  x: Math.max(leftEdge, Math.min(workspace.width - width - EDGE.right, x)),
  y: Math.max(EDGE.top, Math.min(workspace.height - height - EDGE.bottom, y)),
});

const PAST_SIZES = 10;
/** From a wall whose own sizes are on that side. */
const AWAY = 42;
const PAST_SWING = 14;
/** Pixels the edge can push it before the other side of the wall is better. */
const PUSHED = 4;

interface Box extends Size {
  /** Distance along the wall of its middle. */
  readonly along: number;
}

/** Past the swing of a door, otherwise beside the sizes. Where the workspace ends too soon, on the other side of the wall. */
export function besideOpening(plan: Plan, opening: Opening, view: View, workspace: Size, leftEdge: number, { along, width, height }: Box): Point {
  const { on, faces, direction, across } = placesOn(plan, opening.wall);
  const isUpright = Math.abs(direction.y) > Math.abs(direction.x);
  const spot = (side: Side, away: number) => {
    const outwards = scale(across, side === "right" ? 1 : -1);
    const at = add(toScreen(view, on(along, faces[side])), scale(outwards, away));
    const wanted = isUpright
      ? { x: at.x - (outwards.x > 0 ? 0 : width), y: at.y - height / 2 }
      : { x: at.x - width / 2, y: at.y - (outwards.y > 0 ? 0 : height) };
    const place = keepInside(wanted, width, workspace, leftEdge, height);
    return { place, pushed: isUpright ? Math.abs(place.x - wanted.x) : Math.abs(place.y - wanted.y) };
  };
  const sizes = sizesSide(plan, opening);
  const away = marksEnd(plan, opening, view) + PAST_SIZES;
  const other = sizes === "right" ? "left" : "right";
  const [first, second] =
    opening.kind === "door"
      ? [spot(other, doorReach(opening) * view.scale + PAST_SWING), spot(sizes, away)]
      : [spot(sizes, away), spot(other, AWAY)];
  return first.pushed > PUSHED && second.pushed < first.pushed ? second.place : first.place;
}

/** Pixels between a piece and its toolbar or field, for the sizes of the piece. */
const PAST_PIECE = 44;

/** Under a piece, or above it when there is no room under it. */
export function besidePiece(piece: Piece, view: View, workspace: Size, leftEdge: number, width: number, height = HEIGHT): Point {
  const box = boxOf(piece).map((corner) => toScreen(view, corner));
  const [xs, ys] = [box.map(({ x }) => x), box.map(({ y }) => y)];
  const x = (Math.min(...xs) + Math.max(...xs) - width) / 2;
  const under = { x, y: Math.max(...ys) + PAST_PIECE };
  const above = { x, y: Math.min(...ys) - PAST_PIECE - height };
  const [first, second] = [under, above].map((wanted) => ({ wanted, place: keepInside(wanted, width, workspace, leftEdge, height) }));
  return first && second && first.place.y !== first.wanted.y && second.place.y === second.wanted.y ? second.place : (first?.place ?? under);
}
