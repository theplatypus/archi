// Furniture, with its usual signs, from the lowest top to the highest. Drawn in millimetres, under the walls.
import { memo } from "react";
import { PIECE_KINDS, type Piece, type Plan, coveringsIn, directionsOf, tooTallIn } from "../../core";
import { fromLowest } from "../../editor/pieces";
import { type View, toScreen } from "../../editor/view";
import { signOf } from "./signs";

/** Pixels under which a piece is too narrow for its sign. */
const SMALLEST_SIGNED = 14;
const LETTER = 6.6;
/** Pixels from the middle of a marked piece, where its sign is, to its name. */
const UNDER_SIGN = 20;

export const Pieces = memo(function Pieces({ plan, ceiling, selected, scale }: { plan: Plan; ceiling: number; selected: string | undefined; scale: number }) {
  return fromLowest(plan).map((piece) => (
    <Drawn
      key={piece.id}
      piece={piece}
      isSelected={piece.id === selected}
      hasSign={Math.min(piece.width, piece.depth) * scale >= SMALLEST_SIGNED}
      warnings={[...coveringsIn(plan), ...tooTallIn({ plan, ceiling })]
        .filter((warning) => warning.piece === piece.id)
        .map(({ message }) => `. ${message}`)
        .join("")}
    />
  ));
});

interface DrawnProps {
  readonly piece: Piece;
  readonly isSelected: boolean;
  readonly hasSign: boolean;
  /** The sentences of the openings that it covers, and of the ceiling that it is too tall for, to be read after its name. */
  readonly warnings: string;
}

const Drawn = memo(function Drawn({ piece, isSelected, hasSign, warnings }: DrawnProps) {
  const { id, kind, name = PIECE_KINDS[kind].name, x, y, angle, width, depth, aboveFloor } = piece;
  const classes = ["piece", ...(aboveFloor > 0 ? ["hung"] : []), ...(warnings === "" ? [] : ["covers"]), ...(isSelected ? ["selected"] : [])];
  return (
    <g className={classes.join(" ")} data-piece={id} data-kind={kind} role="img" aria-label={name + warnings} transform={`translate(${x} ${y}) rotate(${angle})`}>
      <rect className="body" x={-width / 2} y={-depth / 2} width={width} height={depth} rx={20} />
      {hasSign && <path className="sign" d={signOf(kind, width, depth)} />}
    </g>
  );
});

/** The names that fit in their piece. Always level, and as large as other texts. */
export function PieceNames({ plan, ceiling, view }: { plan: Plan; ceiling: number; view: View }) {
  const marked = new Set([...coveringsIn(plan), ...tooTallIn({ plan, ceiling })].map(({ piece }) => piece));
  return [...plan.pieces.values()].map((piece) => {
    const text = piece.name ?? (piece.kind === "other" ? PIECE_KINDS.other.name : "");
    if (text === "" || levelRoom(piece) * view.scale < text.length * LETTER) return null;
    const { x, y } = toScreen(view, piece);
    return (
      <text key={piece.id} className="piece-name" x={x} y={marked.has(piece.id) ? y + UNDER_SIGN : y}>
        {text}
      </text>
    );
  });
}

/** From side to side through its middle, level on screen. */
function levelRoom(piece: Piece): number {
  const { across, front } = directionsOf(piece);
  return Math.min(piece.width / Math.abs(across.x), piece.depth / Math.abs(front.x));
}
