// The step being drawn: its points, and the length of the line to the pointer. The plan itself already shows it once it can be finished.
import { distance } from "../../core";
import { isAttached } from "../../editor/snapping";
import type { DrawingStep } from "../../editor/steps";
import { type View, toScreen } from "../../editor/view";
import { SizeLine } from "./Sizes";

const AWAY = 18;

export function StepPreview({ drawing: { points, aim, next, reason }, view }: { drawing: DrawingStep; view: View }) {
  const last = points.at(-1);
  const all = [...points, ...(aim ? [aim] : [])];
  const places = all.map(({ at }) => toScreen(view, at));
  return (
    <>
      {places.length > 1 && <polyline className={reason === undefined ? "step-line drawn" : "step-line drawn refused"} points={places.map(({ x, y }) => `${x} ${y}`).join(" ")} />}
      {last && aim && <SizeLine from={toScreen(view, last.at)} to={toScreen(view, aim.at)} away={AWAY} length={distance(last.at, aim.at)} look="chip" />}
      {places.map(({ x, y }, i) => {
        const target = all[i];
        // Larger where it joins a wall, a step or its own start.
        const isJoined = target !== undefined && (isAttached(target) || (i === points.length && next !== undefined));
        return <circle key={i} className="anchor" cx={x} cy={y} r={isJoined ? 8 : 5} />;
      })}
    </>
  );
}
