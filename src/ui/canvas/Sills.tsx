// Doors and plain openings between two heights: marks towards the lower side, and the difference. See rule 84 of design/README.md.
import { type Opening, type Plan, type Point, add, distance, edgesOf, formatLength, scale, subtract } from "../../core";
import { placesOn, sizesSide, stepIn } from "../../editor/openings";
import { type View, toScreen } from "../../editor/view";
import { marksEnd } from "./OpeningMarks";
import { MARK } from "./Steps";

/** Pixels: of a letter, and of the edges beside the text together. */
const LETTER = 6.3;
const BESIDE = 10;
const HEIGHT = 18;
/** Pixels between the wall and the text, more where the marks are. */
const AWAY = { plain: 6, marked: 12, sizes: 34 };
/** Pixels. Under a narrower opening, the text would say nothing about which one it belongs to. */
const NARROWEST = 22;

interface SillsProps {
  readonly plan: Plan;
  readonly view: View;
  readonly selected: string | undefined;
  /** Whether the sizes of this wall are shown, which are along it. */
  readonly hasSizes: (wall: string) => boolean;
}

/** In pixels, so that marks and text keep their size. */
export function Sills({ plan, view, selected, hasSizes }: SillsProps) {
  if (plan.levels.length === 0) return null;
  return [...plan.openings.values()].map((opening) => <Sill key={opening.id} plan={plan} opening={opening} view={view} isSelected={opening.id === selected} hasSizes={hasSizes(opening.wall)} />);
}

function Sill({ plan, opening, view, isSelected, hasSizes }: { plan: Plan; opening: Opening; view: View; isSelected: boolean; hasSizes: boolean }) {
  const step = stepIn(plan, opening);
  if (!step) return null;
  const { on, faces, direction, across } = placesOn(plan, opening.wall);
  const outwards = (side: "left" | "right") => (side === "right" ? across : scale(across, -1));
  const { from, to } = edgesOf(opening);
  const [start, end] = [toScreen(view, on(from, faces[step.lower])), toScreen(view, on(to, faces[step.lower]))];
  const count = Math.max(2, Math.round(distance(start, end) / MARK.apart));
  const long = scale(outwards(step.lower), MARK.long);
  const marks = Array.from({ length: count }, (_, i) => {
    const mark = add(start, scale(subtract(end, start), (i + 0.5) / count));
    return lineOf(mark, add(mark, long));
  });

  const text = `${formatLength(step.by)} cm`;
  const width = text.length * LETTER + BESIDE;
  // Where no leaf opens, and past the sizes of the wall or of the selected opening, which are there too. A selected plain opening has its sizes and its
  // toolbar on one side, and nothing on the other.
  const sizes = sizesSide(plan, opening);
  const isApart = opening.kind === "plain" && isSelected;
  const side = isApart ? (sizes === "left" ? "right" : "left") : opening.kind === "plain" ? step.lower : sizes;
  const isUpright = Math.abs(direction.y) > Math.abs(direction.x);
  const gap = isSelected && !isApart ? marksEnd(plan, opening, view) + AWAY.plain : hasSizes ? AWAY.sizes : side === step.lower ? AWAY.marked : AWAY.plain;
  const { x, y } = add(toScreen(view, on(opening.at, faces[side])), scale(outwards(side), gap + (isUpright ? width : HEIGHT) / 2));
  return (
    <g className="sill" role="img" aria-label={`Step of ${text} in the ${opening.kind === "door" ? "door" : "opening"}`}>
      <path className="step-line" d={lineOf(start, end)} />
      <path className="step-line mark" d={marks.join("")} />
      {opening.width * view.scale > NARROWEST && (
        <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
          <rect x={-width / 2} y={-HEIGHT / 2} width={width} height={HEIGHT} rx={4} />
          <text>{text}</text>
        </g>
      )}
    </g>
  );
}

const lineOf = (from: Point, to: Point) => `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
