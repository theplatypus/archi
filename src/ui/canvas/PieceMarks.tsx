// The width and depth of the selected or placed piece, how far the walls are straight ahead of its sides, and its round handle.
import { type Piece, type Plan, type Point, add, boxOf, directionsOf, distanceToWall, scale } from "../../core";
import { type View, toScreen } from "../../editor/view";
import { SizeLine } from "./Sizes";
import { gripAttributes } from "./useGestures";

/** Pixels between the piece and the line of its own sizes. */
const AWAY = 22;
/** Millimetres. Less than this reads as 0 cm, and further away nobody asks. */
const SHOWN = { least: 5, most: 50_000 };
/** Pixels that a size needs beside the piece before it goes to the other side. */
const ROOM = { width: 60, depth: 140 };

export function PieceMarks({ plan, piece, view }: { plan: Plan; piece: Piece; view: View }) {
  const { across, front } = directionsOf(piece);
  const sideways = (direction: Point, half: number) => {
    const from = add(piece, scale(direction, half));
    return { from, direction, away: distanceToWall(plan, from, direction) ?? Infinity };
  };
  const left = sideways(scale(across, -1), piece.width / 2);
  const right = sideways(across, piece.width / 2);
  const behind = sideways(scale(front, -1), piece.depth / 2);
  const ahead = sideways(front, piece.depth / 2);
  const [backLeft, backRight, frontRight, frontLeft] = boxOf(piece);
  // On the sides with the most room. A line goes to the right of its direction, here out of the piece.
  const isInFront = ahead.away >= Math.min(ROOM.width / view.scale, behind.away);
  const isOnRight = right.away >= Math.min(ROOM.depth / view.scale, left.away);
  const own: { name: string; ends: readonly [Point, Point]; length: number }[] = [
    { name: "width", ends: isInFront ? [frontLeft, frontRight] : [backRight, backLeft], length: piece.width },
    { name: "depth", ends: isOnRight ? [frontRight, backRight] : [backLeft, frontLeft], length: piece.depth },
  ];
  return (
    <g className="piece-sizes">
      {[left, right, behind, ahead].map(({ from, direction, away }, i) =>
        away < SHOWN.least || away > SHOWN.most ? null : (
          <SizeLine key={i} from={toScreen(view, from)} to={toScreen(view, add(from, scale(direction, away)))} away={0} length={away} look="selected" />
        ),
      )}
      {own.map(({ name, ends: [from, to], length }) => (
        <SizeLine key={name} from={toScreen(view, from)} to={toScreen(view, to)} away={AWAY} length={length} look="chip" />
      ))}
    </g>
  );
}

/** Pixels from the sides of the piece to the round handle, and from its middle, where it clears the sizes of a small piece. */
const PAST_SIDE = 14;
const CLEAR = 40;

/** Turns the piece. It is past the corner on the right of the front, and stays there while it turns. */
export function TurnHandle({ piece, view }: { piece: Piece; view: View }) {
  const { across, front } = directionsOf(piece);
  const away = (size: number) => Math.max((size / 2) * view.scale + PAST_SIDE, CLEAR);
  const { x, y } = add(toScreen(view, piece), add(scale(across, away(piece.width)), scale(front, away(piece.depth))));
  return (
    <g className="handle turn" {...gripAttributes({ kind: "turn", id: piece.id })} transform={`translate(${x} ${y})`}>
      <circle r={13} />
      <circle className="knob" r={9} />
      <path d="M-4 1a4 4 0 1 1 2 3M-6 -1l2 2.5 2.5-2" />
    </g>
  );
}
