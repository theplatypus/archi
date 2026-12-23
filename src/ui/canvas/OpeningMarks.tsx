// The width of the selected or placed opening, and its distance to what is on each side.
import { type Opening, type Plan, edgesOf, formatLength, spaceOf } from "../../core";
import { placesOn, sizesSide } from "../../editor/openings";
import { type View, toScreen } from "../../editor/view";
import { SizeLine } from "./Sizes";

/** Pixels between the wall and the line. */
const AWAY = 20;
/** Pixels between the line and the distances that are too short for their label. */
const NEXT_ROW = 23;
/** Millimetres. Less than this reads as 0 cm. */
const LEAST = 5;

/** Pixels, without any margin. */
const widthOf = (length: number) => formatLength(length).length * 7.6 + 25;

function stretchesOf(plan: Plan, opening: Opening, view: View) {
  const space = spaceOf(plan, opening.id);
  if (!space) return [];
  const { from, to } = edgesOf(opening);
  return [
    { name: "before", start: space.from, end: from },
    { name: "width", start: from, end: to },
    { name: "after", start: to, end: space.to },
  ]
    .filter(({ start, end }) => end - start >= LEAST)
    .map((stretch) => {
      const length = stretch.end - stretch.start;
      return { ...stretch, length, isShort: stretch.name !== "width" && length * view.scale < widthOf(length) + 4 };
    });
}

/** Pixels from the wall to the far side of these sizes. */
export const marksEnd = (plan: Plan, opening: Opening, view: View): number =>
  AWAY + 12 + (stretchesOf(plan, opening, view).some(({ isShort }) => isShort) ? NEXT_ROW : 0);

export function OpeningMarks({ plan, opening, view }: { plan: Plan; opening: Opening; view: View }) {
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
            {...(isShort ? { labelOff: { x: along, y: NEXT_ROW } } : {})}
          />
        );
      })}
    </g>
  );
}
