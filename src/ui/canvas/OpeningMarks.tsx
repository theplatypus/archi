// The width of the selected or placed opening, its distance to what is on each side, and its handles.
import { type Opening, type Plan, edgesOf, formatLength, spaceOf } from "../../core";
import { type OpeningPart, placesOn, sizesSide } from "../../editor/openings";
import { type View, toScreen } from "../../editor/view";
import { cursorAlong } from "./Openings";
import { SizeLine } from "./Sizes";
import { gripAttributes } from "./useGestures";

/** Pixels between the wall and the line. */
const AWAY = 20;
/** Pixels between the line and the distances that are too short for their label. */
const NEXT_ROW = 23;
/** Millimetres. Less than this reads as 0 cm. */
const LEAST = 5;

/** Pixels, without any margin. Enough for the wide letters of Linux too. */
const widthOf = (length: number) => formatLength(length).length * 7.6 + 30;

function stretchesOf(plan: Plan, opening: Opening, view: View) {
  const space = spaceOf(plan, opening.id);
  if (!space) return [];
  const { from, to } = edgesOf(opening);
  const stretches: { name: OpeningPart; start: number; end: number }[] = [
    { name: "before", start: space.from, end: from },
    { name: "width", start: from, end: to },
    { name: "after", start: to, end: space.to },
  ];
  return stretches
    .filter(({ start, end }) => end - start >= LEAST)
    .map((stretch) => {
      const length = stretch.end - stretch.start;
      return { ...stretch, length, isShort: stretch.name !== "width" && length * view.scale < widthOf(length) + 4 };
    });
}

/** Pixels from the wall to the far side of these sizes. */
export const marksEnd = (plan: Plan, opening: Opening, view: View): number =>
  AWAY + 12 + (stretchesOf(plan, opening, view).some(({ isShort }) => isShort) ? NEXT_ROW : 0);

const PARTS: readonly string[] = ["before", "width", "after"] satisfies OpeningPart[];

export function openingSizeAt(target: EventTarget): OpeningPart | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-opening-size]") : null;
  const part = element?.dataset.openingSize;
  return part !== undefined && PARTS.includes(part) ? (part as OpeningPart) : undefined;
}

interface OpeningMarksProps {
  readonly plan: Plan;
  readonly opening: Opening;
  readonly view: View;
  /** Whether a click on a size opens its field. */
  readonly canType: boolean;
}

export function OpeningMarks({ plan, opening, view, canType }: OpeningMarksProps) {
  const side = sizesSide(plan, opening);
  const { on, faces } = placesOn(plan, opening.wall);
  return (
    <g className="opening-size">
      {stretchesOf(plan, opening, view).map(({ name, start, end, length, isShort }) => {
        const ends = [toScreen(view, on(start, faces[side])), toScreen(view, on(end, faces[side]))] as const;
        // A line goes to the right of its direction.
        const [first, last] = side === "right" ? ends : [ends[1], ends[0]];
        // On its own row, and towards the opening rather than over the wall at the corner.
        const inwards = (name === "before") === (side === "right") ? 1 : -1;
        const along = inwards * Math.max(0, (widthOf(length) - length * view.scale) / 2);
        return (
          <SizeLine
            key={name}
            from={first}
            to={last}
            away={AWAY}
            length={length}
            look={name === "width" ? "chip" : "selected"}
            {...(canType ? { attributes: { "data-opening-size": name } } : {})}
            {...(isShort ? { labelOff: { x: along, y: NEXT_ROW } } : {})}
          />
        );
      })}
    </g>
  );
}

/** One on each edge. They get smaller on a narrow opening, so that it can still be held between them. */
export function OpeningHandles({ plan, opening, view }: { plan: Plan; opening: Opening; view: View }) {
  const { on, faces, direction } = placesOn(plan, opening.wall);
  const { from, to } = edgesOf(opening);
  const width = opening.width * view.scale;
  const radius = Math.max(3, Math.min(6, width / 5));
  return ([["start-edge", from], ["end-edge", to]] as const).map(([kind, along]) => {
    const { x, y } = toScreen(view, on(along, (faces.left + faces.right) / 2));
    return (
      <g key={kind} className="handle" {...gripAttributes({ kind, id: opening.id })}>
        <circle style={{ cursor: cursorAlong(direction) }} cx={x} cy={y} r={Math.max(radius, Math.min(13, width / 4))} />
        <circle className="knob" style={{ cursor: cursorAlong(direction) }} cx={x} cy={y} r={radius} />
      </g>
    );
  });
}
