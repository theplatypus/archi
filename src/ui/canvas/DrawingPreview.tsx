// The wall being drawn: its ends, its length, and its angle to the wall it starts from. The plan itself already shows it when it is possible.
import { THICKNESS, add, angleBeside, distance, rightOf, scale, subtract, unit, wallOf } from "../../core";
import type { Drawing } from "../../editor/drawing";
import type { Target } from "../../editor/snapping";
import { type View, toScreen } from "../../editor/view";
import { AngleMark } from "./GestureHints";
import { SizeLine } from "./Sizes";
import { pathOf } from "./Walls";

export function DrawingPreview({ drawing: { start, aim, next, reason, wallKind }, view }: { drawing: Drawing; view: View }) {
  const half = (THICKNESS[wallKind] / 2) * view.scale;
  const [from, to] = [start, aim].map((target) => target && toScreen(view, target.at));
  const across = from && to && scale(rightOf(unit(subtract(to, from))), half);
  const corner = next && wallOf(next.preview, next.wall).start;
  return (
    <>
      {reason && from && to && across && (
        <path className="wall selected refused" d={pathOf([add(from, across), add(to, across), subtract(to, across), subtract(from, across)])} />
      )}
      {(next || reason) && start && aim && from && to && (
        <SizeLine from={from} to={to} away={20 + half} length={distance(start.at, aim.at)} look="chip" />
      )}
      {next && corner !== undefined && (
        <AngleMark plan={next.preview} corner={corner} angle={angleBeside(next.preview, corner, next.wall)} view={view} />
      )}
      {start && <End target={start} view={view} />}
      {aim && <End target={aim} view={view} />}
    </>
  );
}

/** Larger where the wall joins a corner or another wall. */
function End({ target: { end, at }, view }: { target: Target; view: View }) {
  const { x, y } = toScreen(view, at);
  return <circle className="anchor" cx={x} cy={y} r={"x" in end ? 5 : 8} />;
}
