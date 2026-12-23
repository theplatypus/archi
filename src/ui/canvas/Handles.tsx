import { type Plan, computed } from "../../core";
import { type View, toScreen } from "../../editor/view";
import { gripAttributes } from "./useGestures";

/** A handle on each corner of the selected walls. */
export function Handles({ plan, view, selection }: { plan: Plan; view: View; selection: readonly string[] }) {
  const { joints } = computed(plan);
  const corners = new Set(
    selection.flatMap((id) => {
      const wall = plan.walls.get(id);
      return wall ? [wall.start, wall.end] : [];
    }),
  );
  return [...corners].map((corner) => {
    const joint = joints.get(corner);
    if (!joint) return null;
    const { x, y } = toScreen(view, joint.middle);
    return (
      <g key={corner} className="handle" {...gripAttributes({ kind: "corner", id: corner })}>
        <circle cx={x} cy={y} r={13} />
        <circle className="knob" cx={x} cy={y} r={7} />
      </g>
    );
  });
}
