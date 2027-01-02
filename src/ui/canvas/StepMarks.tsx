// The sizes of the selected step: the length of each line, and how far the walls are on both sides of the one that was clicked.
import { type FloorStep, type Plan, type Point, computed, distance, distanceToSegment, linesOf } from "../../core";
import { type ChosenStep, type StepGap, type StepSizeName, gapsBeside } from "../../editor/steps";
import { type View, toScreen } from "../../editor/view";
import { hasName } from "./RoomLabel";
import { SizeLine } from "./Sizes";

/** Pixels between a line and its length. */
const AWAY = 16;
/** Where along the line the distances can be measured, the best first. Across a platform they leave its middle to the label of its height. */
const PARTS = { open: [0.5, 0.35, 0.65, 0.2, 0.8], closed: [0.2, 0.35, 0.5, 0.65, 0.8] };
/** Half of the room that a name takes, with a gap, in pixels. */
const NAME = { across: 60, down: 34 };

export const endOfGap = ({ from, towards, length }: StepGap): Point => ({ x: from.x + towards.x * length, y: from.y + towards.y * length });

export function stepSizeAt(target: EventTarget): StepSizeName | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-step-size]") : null;
  const { stepSize: side, part } = element?.dataset ?? {};
  return part && (side === "left" || side === "right") ? { side, part: Number(part) } : undefined;
}

/** The distances on both sides of a line, where they don't cross the name of a room. At the best place if there is none. */
export function gapsShown(plan: Plan, step: FloorStep, { line: index }: ChosenStep, view: View) {
  const line = linesOf(step)[index];
  if (!line) return undefined;
  const names = computed(plan).rooms.filter((room) => hasName(room, view.scale)).map(({ labelAt }) => toScreen(view, labelAt));
  const found = PARTS[step.closed ? "closed" : "open"].map((part) => ({ part, gaps: gapsBeside(plan, line, part) }));
  const isClear = ({ gaps }: (typeof found)[number]) =>
    gaps.every((gap) => {
      const [start, end] = [toScreen(view, gap.from), toScreen(view, endOfGap(gap))];
      // Taller than a name when the distance is written upright, which then crosses it from the side.
      const isUpright = Math.abs(end.y - start.y) > Math.abs(end.x - start.x);
      return names.every((name) => distanceToSegment(name, start, end) > (isUpright ? NAME.across : NAME.down));
    });
  return found.find(isClear) ?? found[0];
}

interface StepMarksProps {
  readonly plan: Plan;
  readonly step: FloorStep;
  readonly chosen: ChosenStep;
  readonly view: View;
  /** Not while the field of a distance is open. */
  readonly hasLengths: boolean;
}

export function StepMarks({ plan, step, chosen, view, hasLengths }: StepMarksProps) {
  const shown = gapsShown(plan, step, chosen, view);
  return (
    <g className="step-sizes">
      {shown?.gaps.map((gap) => (
        <SizeLine
          key={gap.side}
          from={toScreen(view, gap.from)}
          to={toScreen(view, endOfGap(gap))}
          away={0}
          length={gap.length}
          look="selected"
          attributes={{ "data-step-size": gap.side, "data-part": String(shown.part) }}
        />
      ))}
      {(hasLengths ? linesOf(step) : []).map(({ start, end }, i) => (
        <SizeLine key={i} from={toScreen(view, start)} to={toScreen(view, end)} away={AWAY} length={distance(start, end)} look="chip" />
      ))}
    </g>
  );
}
