// Marks both a piece of furniture and the opening that it covers, and what is too tall for the ceiling: stripes, a thick line and a sign, never colour alone.
// Drawn on screen, so that the stripes keep their width. The sizes of what is selected go between the stripes and the signs.
import { type Opening, type Plan, type Point, boxOf, coveringsIn, edgesOf, tooTallIn } from "../../core";
import { placesOn, sizesSide } from "../../editor/openings";
import { seenFrom } from "../../editor/snapping";
import { type View, toScreen } from "../../editor/view";
import { marksEnd } from "./OpeningMarks";
import { pathOf } from "./Walls";

/** Pixels outside what is selected, which has its own line. */
const OUTSIDE = 3;
/** Pixels, from the middle of a sign to its edge, and with the half of the width of an opening that is written beside it. */
export const SIGN = 12;
const BESIDE_WIDTH = 42;

interface CoveringsProps {
  readonly plan: Plan;
  readonly ceiling: number;
  readonly view: View;
  readonly selected: string | undefined;
}

/** The pieces and the openings to mark, each one once, whatever the reasons. */
export function markedIn(plan: Plan, ceiling: number) {
  const reasons: readonly { piece?: string; opening?: string }[] = [...coveringsIn(plan), ...tooTallIn({ plan, ceiling })];
  return {
    pieces: [...new Set(reasons.map(({ piece }) => piece))].flatMap((id) => plan.pieces.get(id ?? "") ?? []),
    openings: [...new Set(reasons.map(({ opening }) => opening))].flatMap((id) => plan.openings.get(id ?? "") ?? []),
  };
}

export function Coverings({ plan, ceiling, view, selected }: CoveringsProps) {
  const { pieces, openings } = markedIn(plan, ceiling);
  if (pieces.length + openings.length === 0) return null;
  const more = (id: string) => (id === selected ? OUTSIDE / view.scale : 0);
  const outlines = [
    ...pieces.map((piece) => ({ id: piece.id, outline: boxOf({ ...piece, width: piece.width + 2 * more(piece.id), depth: piece.depth + 2 * more(piece.id) }) })),
    ...openings.map((opening) => {
      const { on, faces } = placesOn(plan, opening.wall);
      const { from, to } = edgesOf(opening);
      const out = more(opening.id);
      const [start, end, left, right] = [from - out, to + out, faces.left - out, faces.right + out];
      return { id: opening.id, outline: [on(start, left), on(end, left), on(end, right), on(start, right)] };
    }),
  ];
  return (
    <g className="coverings" aria-hidden="true">
      <defs>
        <pattern id="stripes" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path className="stripe" d="M0 0V8" />
        </pattern>
      </defs>
      {outlines.map(({ id, outline }) => (
        <path key={id} className="covering" data-covering={id} d={pathOf(outline.map((point) => toScreen(view, point)))} fill="url(#stripes)" />
      ))}
    </g>
  );
}

/** Over everything but the handles. */
export function CoveringSigns({ plan, ceiling, view, selected }: CoveringsProps) {
  const { pieces, openings } = markedIn(plan, ceiling);
  if (pieces.length + openings.length === 0) return null;
  const chosen = plan.openings.get(selected ?? "");
  const signs = [
    ...pieces.map((piece) => ({ id: piece.id, at: chosen ? pastSizes(plan, chosen, piece, view) : piece })),
    ...openings.map(({ id, wall, at }) => {
      const { on, faces } = placesOn(plan, wall);
      return { id, at: on(at, (faces.left + faces.right) / 2) };
    }),
  ];
  return (
    <g className="coverings" aria-hidden="true">
      {signs.map(({ id, at }) => {
        return <CoveringSign key={id} id={id} at={toScreen(view, at)} />;
      })}
    </g>
  );
}

export function CoveringSign({ id, at: { x, y } }: { id: string; at: Point }) {
  return (
    <g className="covering-sign" data-sign={id} transform={`translate(${x} ${y})`}>
      <path d="M0-11 11.5 9H-11.5z" />
      <path className="bang" d="M0-4v6M0 5.5v.5" />
    </g>
  );
}

/** Where the sign of a piece goes, so that it doesn't hide the width of the selected opening behind the piece. */
function pastSizes(plan: Plan, opening: Opening, middle: Point, view: View): Point {
  const { on, faces } = placesOn(plan, opening.wall);
  const { along, side: ownSide, beside } = seenFrom(plan, opening.wall, middle);
  const side = sizesSide(plan, opening);
  const past = marksEnd(plan, opening, view) + SIGN;
  const isOver = ownSide === side && beside * view.scale < past && Math.abs(along - opening.at) * view.scale < BESIDE_WIDTH;
  return isOver ? on(along, faces[side] + ((side === "right" ? 1 : -1) * past) / view.scale) : middle;
}
