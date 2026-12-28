// The width and depth of the selected or placed piece, how far the walls are straight ahead of its sides, and its handles.
import { type Piece, type Plan, type Point, add, boxOf, directionsOf, scale } from "../../core";
import { type PiecePart, type PieceSide, sideOf, wallAhead } from "../../editor/pieces";
import { type View, toScreen } from "../../editor/view";
import { cursorAlong } from "./Openings";
import { SizeLine } from "./Sizes";
import { gripAttributes } from "./useGestures";

/** Pixels between the piece and the line of its own sizes. */
const AWAY = 22;
/** Millimetres. Less than this reads as 0 cm, and further away nobody asks. */
const SHOWN = { least: 5, most: 50_000 };
/** Pixels that a size needs beside the piece before it goes to the other side. */
const ROOM = { width: 60, depth: 140 };

const SIDES: readonly PieceSide[] = ["left", "right", "back", "front"];
const PARTS: readonly string[] = ["width", "depth", ...SIDES] satisfies PiecePart[];

export function pieceSizeAt(target: EventTarget): PiecePart | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-piece-size]") : null;
  const part = element?.dataset.pieceSize;
  return part !== undefined && PARTS.includes(part) ? (part as PiecePart) : undefined;
}

interface PieceMarksProps {
  readonly plan: Plan;
  readonly piece: Piece;
  readonly view: View;
  /** Whether a click on a size opens its field. */
  readonly canType: boolean;
}

export function PieceMarks({ plan, piece, view, canType }: PieceMarksProps) {
  const sideways = (side: PieceSide) => ({ side, away: wallAhead(plan, piece, side) ?? Infinity, ...sideOf(piece, side) });
  const [left, right, behind, ahead] = [sideways("left"), sideways("right"), sideways("back"), sideways("front")];
  const typed = (part: PiecePart) => (canType ? { attributes: { "data-piece-size": part } } : {});
  const [backLeft, backRight, frontRight, frontLeft] = boxOf(piece);
  // On the sides with the most room. A line goes to the right of its direction, here out of the piece.
  const isInFront = ahead.away >= Math.min(ROOM.width / view.scale, behind.away);
  const isOnRight = right.away >= Math.min(ROOM.depth / view.scale, left.away);
  const own: { name: "width" | "depth"; ends: readonly [Point, Point]; length: number }[] = [
    { name: "width", ends: isInFront ? [frontLeft, frontRight] : [backRight, backLeft], length: piece.width },
    { name: "depth", ends: isOnRight ? [frontRight, backRight] : [backLeft, frontLeft], length: piece.depth },
  ];
  return (
    <g className="piece-sizes">
      {[left, right, behind, ahead].map(({ side, middle, out, away }) =>
        away < SHOWN.least || away > SHOWN.most ? null : (
          <SizeLine
            key={side}
            from={toScreen(view, middle)}
            to={toScreen(view, add(middle, scale(out, away)))}
            away={0}
            length={away}
            look="selected"
            {...typed(side)}
          />
        ),
      )}
      {own.map(({ name, ends: [from, to], length }) => (
        <SizeLine key={name} from={toScreen(view, from)} to={toScreen(view, to)} away={AWAY} length={length} look="chip" {...typed(name)} />
      ))}
    </g>
  );
}

/** Pixels from the sides of the piece to the round handle, and from its middle, where it clears the sizes of a small piece. */
const PAST_SIDE = 14;
const CLEAR = 40;

/** One on each side, which changes the size of the piece, and a round one, which turns it. */
export function PieceHandles({ piece, view }: { piece: Piece; view: View }) {
  return (
    <>
      {SIDES.map((side) => (
        <SideHandle key={side} side={side} piece={piece} view={view} />
      ))}
      <TurnHandle piece={piece} view={view} />
    </>
  );
}

/** It gets smaller on a small piece, so that the piece can still be held between them. */
function SideHandle({ side, piece, view }: { side: PieceSide; piece: Piece; view: View }) {
  const { middle, out, size } = sideOf(piece, side);
  const { x, y } = toScreen(view, middle);
  const long = piece[size] * view.scale;
  const radius = Math.max(3, Math.min(6, long / 5));
  const style = { cursor: cursorAlong(out) };
  return (
    <g className="handle" {...gripAttributes({ kind: `${side}-side`, id: piece.id })}>
      <circle style={style} cx={x} cy={y} r={Math.max(radius, Math.min(13, long / 4))} />
      <circle className="knob" style={style} cx={x} cy={y} r={radius} />
    </g>
  );
}

/** Turns the piece. It is past the corner on the right of the front, and stays there while it turns. */
function TurnHandle({ piece, view }: { piece: Piece; view: View }) {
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
