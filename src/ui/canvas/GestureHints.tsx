// What helps during a gesture: the angle at the corner, the lines that attract, and a few words by the pointer.
import { type Plan, type Point, add, angleAt, computed, scale } from "../../core";
import type { Guide } from "../../editor/snapping";
import { type View, toScreen } from "../../editor/view";
import { useEditorState } from "../useEditor";

const FAR = 10_000;
const HINT_WIDTH = 220;

export function GestureMarks({ view }: { view: View }) {
  const mode = useEditorState((state) => state.mode);
  if (mode.kind !== "dragging" && mode.kind !== "splitting") return null;
  return (
    <>
      {mode.guides.map((guide, i) => (
        <GuideLine key={i} guide={guide} view={view} />
      ))}
      {mode.kind === "dragging" && mode.grip.kind === "corner" && <AngleMark plan={mode.preview} corner={mode.grip.id} view={view} />}
    </>
  );
}

function GuideLine({ guide: { through, direction }, view }: { guide: Guide; view: View }) {
  const at = toScreen(view, through);
  const [from, to] = [add(at, scale(direction, -FAR)), add(at, scale(direction, FAR))];
  return <line className="guide" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
}

const RADIUS = 40;

function AngleMark({ plan, corner, view }: { plan: Plan; corner: string; view: View }) {
  const angle = angleAt(plan, corner);
  const joint = computed(plan).joints.get(corner);
  if (!angle || !joint) return null;
  const centre = toScreen(view, joint.middle);
  const on = (turn: number, away: number): Point => add(centre, { x: Math.cos(turn) * away, y: Math.sin(turn) * away });
  const [from, to] = [on(angle.start, RADIUS), on(angle.start + angle.sweep, RADIUS)];
  const label = on(angle.start + angle.sweep / 2, RADIUS + 4);
  return (
    <g className="angle">
      <path d={`M${from.x} ${from.y}A${RADIUS} ${RADIUS} 0 0 1 ${to.x} ${to.y}`} />
      <circle cx={label.x} cy={label.y} r={18} />
      <text x={label.x} y={label.y}>
        {Math.round((angle.sweep * 180) / Math.PI)}°
      </text>
    </g>
  );
}

/** A few words by the pointer: why the plan stops following, or what the tool expects. */
export function PointerHint() {
  const mode = useEditorState((state) => state.mode);
  const view = useEditorState((state) => state.view);
  const { width } = useEditorState((state) => state.size);
  if ((mode.kind !== "dragging" && mode.kind !== "splitting") || !mode.pointer) return null;
  const help = mode.kind === "splitting" ? (mode.cut ? "Click to split. Esc to cancel" : "Point at a wall to split it") : undefined;
  const text = mode.reason ?? help;
  if (text === undefined) return null;
  const { x, y } = toScreen(view, mode.pointer);
  // Further away while splitting, to leave the lengths beside the wall readable.
  const away = mode.kind === "splitting" ? { x: 44, y: 52 } : { x: 16, y: 20 };
  // On the other side of the pointer when there is no room on its right.
  const side = x + away.x + HINT_WIDTH > width ? { right: width - x + away.x } : { left: x + away.x };
  return (
    <div className={mode.reason ? "hint reason" : "hint"} role="status" style={{ ...side, top: y + away.y }}>
      {text}
    </div>
  );
}
