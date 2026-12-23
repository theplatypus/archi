// What helps during a gesture: the angle at the corner, the lines that attract, and a few words by the pointer.
import { type Angle, type Plan, type Point, add, angleAt, computed, scale } from "../../core";
import type { Drawing } from "../../editor/drawing";
import type { Dragging, Splitting } from "../../editor/modes";
import type { Guide } from "../../editor/snapping";
import { type View, toScreen } from "../../editor/view";
import { useEditorState } from "../useEditor";

const FAR = 10_000;
const HINT_WIDTH = 220;

export function GestureMarks({ view }: { view: View }) {
  const mode = useEditorState((state) => state.mode);
  if (mode.kind !== "dragging" && mode.kind !== "splitting" && mode.kind !== "drawing") return null;
  return (
    <>
      {mode.guides.map((guide, i) => (
        <GuideLine key={i} guide={guide} view={view} />
      ))}
      {mode.kind === "dragging" && mode.corner !== undefined && (
        <AngleMark plan={mode.preview} corner={mode.corner} angle={angleAt(mode.preview, mode.corner)} view={view} />
      )}
    </>
  );
}

function GuideLine({ guide: { through, direction }, view }: { guide: Guide; view: View }) {
  const at = toScreen(view, through);
  const [from, to] = [add(at, scale(direction, -FAR)), add(at, scale(direction, FAR))];
  return <line className="guide" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
}

const RADIUS = 40;

interface AngleMarkProps {
  readonly plan: Plan;
  readonly corner: string;
  readonly angle: Angle | undefined;
  readonly view: View;
}

export function AngleMark({ plan, corner, angle, view }: AngleMarkProps) {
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

function helpFor(mode: Dragging | Splitting | Drawing): string | undefined {
  if (mode.kind === "splitting") return mode.cut ? "Click to split. Esc to cancel" : "Point at a wall to split it";
  if (mode.kind === "dragging") return undefined;
  if (!mode.start) return "Click to start";
  if (mode.typed === "") return "Click, or type a length. Esc to stop";
  return mode.next ? `${mode.typed} cm, press Enter` : `${mode.typed} cm. Point where the wall goes`;
}

/** A few words by the pointer: why the plan stops following, or what the tool expects. */
export function PointerHint() {
  const mode = useEditorState((state) => state.mode);
  const view = useEditorState((state) => state.view);
  const { width } = useEditorState((state) => state.size);
  if ((mode.kind !== "dragging" && mode.kind !== "splitting" && mode.kind !== "drawing") || !mode.pointer) return null;
  const typed = mode.kind === "drawing" && mode.typed !== "" ? `${mode.typed} cm. ` : "";
  const text = mode.reason ? typed + mode.reason : helpFor(mode);
  if (text === undefined) return null;
  const { x, y } = toScreen(view, mode.pointer);
  // Further away with a tool, to leave the lengths beside the wall readable.
  const away = mode.kind === "dragging" ? { x: 16, y: 20 } : { x: 44, y: 52 };
  // On the other side of the pointer when there is no room on its right.
  const side = x + away.x + HINT_WIDTH > width ? { right: width - x + away.x } : { left: x + away.x };
  return (
    <div className={mode.reason ? "hint reason" : "hint"} role="status" style={{ ...side, top: y + away.y }}>
      {text}
    </div>
  );
}
