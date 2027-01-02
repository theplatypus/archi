// Steps and the shade of what lies lower, as in rule 78 of design/README.md. A step is a thin line with marks towards its lower side: never colour alone.
import { memo } from "react";
import { type FloorStep, type Plan, type Point, type StepPart, add, directionOfLine, distance, formatLength, levelsIn, linesOf, partsOfStep, rightOf, scale, subtract } from "../../core";
import { lowerSideOf } from "../../editor/steps";
import { type View, toScreen } from "../../editor/view";
import { cursorAlong } from "./Openings";
import { gripAttributes } from "./useGestures";
import { pathOf } from "./Walls";

/** Pixels between two marks, and their length. */
export const MARK = { apart: 11, long: 6 };
/** Millimetres. Less than this reads as the same height. */
const SAME = 0.5;
/** The darkest shade, and how dark it is just below the main height and for each metre more. */
const SHADE = { most: 0.15, least: 0.04, perMetre: 0.1 };

export const evenOdd = ({ outline, holes }: { readonly outline: readonly Point[]; readonly holes: readonly (readonly Point[])[] }) => [outline, ...holes].map(pathOf).join("");

/** Drawn in millimetres under the furniture, which is then caught first. The marks keep their size on screen. */
export const Steps = memo(function Steps({ plan, selected, scale: pixels }: { plan: Plan; selected: string | undefined; scale: number }) {
  // A home without steps and heights costs nothing.
  if (plan.steps.size === 0 && plan.levels.length === 0) return null;
  return (
    <>
      {levelsIn(plan).map((level, i) =>
        level.height > -SAME ? null : (
          <path key={i} className="shade" fillRule="evenodd" fillOpacity={Math.min(SHADE.most, SHADE.least - (level.height / 1_000) * SHADE.perMetre).toFixed(3)} d={evenOdd(level)} />
        ),
      )}
      {[...plan.steps.values()].map((step) => (
        <Drawn key={step.id} plan={plan} step={step} isSelected={step.id === selected} pixels={pixels} />
      ))}
    </>
  );
});

function Drawn({ plan, step, isSelected, pixels }: { plan: Plan; step: FloorStep; isSelected: boolean; pixels: number }) {
  const parts = partsOfStep(plan, step);
  const divides = ({ left, right }: StepPart) => left !== undefined && right !== undefined && left !== right;
  const by = lowerSideOf(plan, step)?.by;
  return (
    <g className={isSelected ? "step-sign selected" : "step-sign"} role="img" aria-label={by === undefined ? "Step without a difference" : `Step of ${formatLength(by)} cm`} data-step={step.id}>
      {parts.length > 0 && <path className="step-line" d={parts.filter(divides).map(lineOf).join("")} />}
      {parts.length > 0 && <path className="step-line open" d={parts.filter((part) => !divides(part)).map(lineOf).join("")} />}
      <path className="step-line mark" d={parts.map((part) => (divides(part) ? marksOf(part, pixels) : "")).join("")} />
      {linesOf(step).map((line, i) => (
        <path key={i} className="step-grip" style={{ cursor: cursorAlong(rightOf(directionOfLine(line))) }} d={lineOf(line)} {...gripAttributes({ kind: "step-line", id: step.id, at: i })} />
      ))}
    </g>
  );
}

const write = ({ x, y }: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
const lineOf = ({ start, end }: { readonly start: Point; readonly end: Point }) => `M${write(start)}L${write(end)}`;

/** Short lines towards the lower side. None without a difference. */
function marksOf({ start, end, left, right }: StepPart, pixels: number): string {
  const difference = (left?.height ?? 0) - (right?.height ?? 0);
  if (Math.abs(difference) < SAME) return "";
  const count = Math.max(1, Math.round((distance(start, end) * pixels) / MARK.apart));
  const long = scale(rightOf(directionOfLine({ start, end })), ((difference > 0 ? 1 : -1) * MARK.long) / pixels);
  return Array.from({ length: count }, (_, i) => {
    const from = add(start, scale(subtract(end, start), (i + 0.5) / count));
    return lineOf({ start: from, end: add(from, long) });
  }).join("");
}

/** A handle on each point of the selected step. */
export function StepHandles({ step, view }: { step: FloorStep; view: View }) {
  return step.points.map((point, i) => {
    const { x, y } = toScreen(view, point);
    return (
      <g key={i} className="handle" {...gripAttributes({ kind: "step-point", id: step.id, at: i })}>
        <circle cx={x} cy={y} r={13} />
        <circle className="knob" cx={x} cy={y} r={6.5} />
      </g>
    );
  });
}
