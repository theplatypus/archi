// What helps during a gesture: the angle at the corner, the lines that attract, and a few words by the pointer.
import { type Angle, type Plan, type Point, add, angleAt, boxOf, computed, scale } from "../../core";
import type { Drawing } from "../../editor/drawing";
import type { Dragging, Splitting } from "../../editor/modes";
import { type Placing, placesOn, sizesSide } from "../../editor/openings";
import type { Furnishing, MovingPiece } from "../../editor/pieces";
import type { Guide } from "../../editor/snapping";
import { type View, toScreen } from "../../editor/view";
import { useEditorState } from "../useEditor";
import { marksEnd } from "./OpeningMarks";

const FAR = 10_000;
const HINT_WIDTH = 220;
const HINT_HEIGHT = 25;
const PAST_CORNER = 12;

export function GestureMarks({ view }: { view: View }) {
  const mode = useEditorState((state) => state.mode);
  if (!("guides" in mode)) return null;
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

function helpFor(mode: Dragging | Splitting | Drawing | Placing | Furnishing | MovingPiece): string | undefined {
  if (mode.kind === "splitting") return mode.cut ? "Click to split. Esc to cancel" : "Point at a wall to split it";
  if (mode.kind === "placing") return mode.place ? "Click to place. Esc to cancel" : "Point at a wall";
  if (mode.kind === "furnishing") return mode.place ? "Click to place. Esc to cancel" : undefined;
  if (mode.kind === "dragging" || mode.kind === "moving-piece") return undefined;
  if (!mode.start) return "Click to start";
  if (mode.typed === "") return "Click, or type a length. Esc to stop";
  return mode.next ? `${mode.typed} cm, press Enter` : `${mode.typed} cm. Point where the wall goes`;
}

/** Which way the sizes of the opening being placed are from its wall, and where they end. */
function sizesBeside({ place }: Placing, view: View) {
  const opening = place?.preview.openings.get(place.opening);
  if (!place || !opening) return undefined;
  const { on, direction, across, faces } = placesOn(place.preview, opening.wall);
  const side = sizesSide(place.preview, opening);
  const towards = scale(across, side === "right" ? 1 : -1);
  const end = add(toScreen(view, on(opening.at, faces[side])), scale(towards, marksEnd(place.preview, opening, view) + 8));
  return { towards, end, isUpright: Math.abs(direction.y) > Math.abs(direction.x) };
}

/** Past a corner of the piece being placed, because its own sizes are beside its sides. */
function cornerOf({ place }: Furnishing, view: View) {
  const piece = place?.preview.pieces.get(place.piece);
  if (!piece) return undefined;
  const box = boxOf(piece).map((corner) => toScreen(view, corner));
  const xs = box.map(({ x }) => x);
  return { left: Math.min(...xs) - PAST_CORNER, right: Math.max(...xs) + PAST_CORNER, bottom: Math.max(...box.map(({ y }) => y)) + PAST_CORNER };
}

/** A few words by the pointer: why the plan stops following, or what the tool expects. */
export function PointerHint() {
  const mode = useEditorState((state) => state.mode);
  const view = useEditorState((state) => state.view);
  const { width, height } = useEditorState((state) => state.size);
  if ((mode.kind !== "dragging" && mode.kind !== "splitting" && mode.kind !== "drawing" && mode.kind !== "placing" && mode.kind !== "furnishing" && mode.kind !== "moving-piece") || !mode.pointer) return null;
  const typed = mode.kind === "drawing" && mode.typed !== "" ? `${mode.typed} cm. ` : "";
  const text = mode.reason ? typed + mode.reason : helpFor(mode);
  if (text === undefined) return null;
  const { x, y } = toScreen(view, mode.pointer);
  // Further away with a tool, to leave the lengths beside the wall readable.
  const away = mode.kind === "dragging" || mode.kind === "moving-piece" ? { x: 16, y: 20 } : { x: 44, y: 52 };
  const sizes = mode.kind === "placing" ? sizesBeside(mode, view) : undefined;
  // On the other side of the pointer when there is no room on its right.
  const isOnLeft = x + away.x + HINT_WIDTH > width;
  const past = sizes?.isUpright && sizes.towards.x > 0 !== isOnLeft ? Math.abs(sizes.end.x - x) : 0;
  const sideways = Math.max(away.x, past);
  const isAbove = sizes?.isUpright === false && sizes.towards.y > 0;
  const corner = mode.kind === "furnishing" ? cornerOf(mode, view) : undefined;
  const beside = corner && {
    ...(corner.right + HINT_WIDTH > width ? { right: width - corner.left } : { left: corner.right }),
    top: Math.min(corner.bottom, height - HINT_HEIGHT),
  };
  const place = beside ?? {
    ...(isOnLeft ? { right: width - x + sideways } : { left: x + sideways }),
    top: isAbove ? Math.max(0, y - away.y - HINT_HEIGHT) : y + away.y,
  };
  return (
    <div className={mode.reason ? "hint reason" : "hint"} role="status" style={place}>
      {text}
    </div>
  );
}
