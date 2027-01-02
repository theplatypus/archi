// What helps during a gesture: the angle at the corner, the lines that attract, and a few words by the pointer.
import { type Angle, type Opening, type Plan, type Point, add, angleAt, boxOf, computed, scale } from "../../core";
import { coveringToTell } from "../../editor/covering";
import type { Drawing } from "../../editor/drawing";
import type { Dragging, Splitting } from "../../editor/modes";
import { type Placing, type Sliding, type Widening, placesOn, sizesSide } from "../../editor/openings";
import type { Furnishing, MovingPiece, Stretching } from "../../editor/pieces";
import { type Guide, isAttached } from "../../editor/snapping";
import type { DrawingStep, MovingStep } from "../../editor/steps";
import { type EditorState, shownPlan } from "../../editor/store";
import { type View, toScreen } from "../../editor/view";
import { useEditorState } from "../useEditor";
import { SIGN } from "./Coverings";
import { marksEnd } from "./OpeningMarks";

const FAR = 10_000;
export const HINT_WIDTH = 220;
/** Those about steps are a little longer. */
const STEP_HINT_WIDTH = 250;
export const HINT_HEIGHT = 25;
/** Of a sentence about a covering, which can take a few lines. As in theme.css. */
export const CARE = { width: 340, height: 44 };
const PAST_CORNER = 12;
/** Leaves the round handle visible too. */
const PAST_HANDLE = 32;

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

function helpForStep({ points: [first], aim, next, typed }: DrawingStep): string {
  if (!first) return aim && isAttached(aim) ? "Click to start here" : "Click on a wall, or here for a platform";
  if (next) return typed === "" ? "Click to finish" : `${typed} cm, press Enter`;
  if (typed !== "") return `${typed} cm, press Enter`;
  return isAttached(first) ? "End it on a wall or a step. Esc to stop" : "Come back to the start. Esc to stop";
}

function helpFor(mode: DrawingStep | MovingStep | Dragging | Splitting | Drawing | Placing | Furnishing | MovingPiece | Stretching): string | undefined {
  if (mode.kind === "splitting") return mode.cut ? "Click to split. Esc to cancel" : "Point at a wall to split it";
  if (mode.kind === "placing") return mode.place ? "Click to place. Esc to cancel" : "Point at a wall";
  if (mode.kind === "furnishing") return mode.place ? "Click to place. Esc to cancel" : undefined;
  if (mode.kind === "drawing-step") return helpForStep(mode);
  if (mode.kind === "dragging" || mode.kind === "moving-piece" || mode.kind === "stretching" || mode.kind === "moving-step") return undefined;
  if (!mode.start) return "Click to start";
  if (mode.typed === "") return "Click, or type a length. Esc to stop";
  return mode.next ? `${mode.typed} cm, press Enter` : `${mode.typed} cm. Point where the wall goes`;
}

/** Which way the sizes of the opening being placed are from its wall, and where they end. */
function sizesBeside(plan: Plan, opening: Opening | undefined, view: View) {
  if (!opening) return undefined;
  const { on, direction, across, faces } = placesOn(plan, opening.wall);
  const side = sizesSide(plan, opening);
  const towards = scale(across, side === "right" ? 1 : -1);
  const end = add(toScreen(view, on(opening.at, faces[side])), scale(towards, marksEnd(plan, opening, view) + 8));
  return { towards, end, isUpright: Math.abs(direction.y) > Math.abs(direction.x) };
}

/** Past a corner of the piece being placed, moved or stretched, because its own sizes are beside its sides. */
function cornerOf(state: EditorState, view: View) {
  const { mode } = state;
  const moved = mode.kind === "moving-piece" ? mode.grip.id : mode.kind === "stretching" ? mode.piece : undefined;
  const held = moved ?? (mode.kind === "furnishing" ? mode.place?.piece : undefined);
  const piece = shownPlan(state).pieces.get(held ?? "");
  if (!piece) return undefined;
  const past = moved !== undefined ? PAST_HANDLE : PAST_CORNER;
  const box = boxOf(piece).map((corner) => toScreen(view, corner));
  const xs = box.map(({ x }) => x);
  return { left: Math.min(...xs) - past, right: Math.max(...xs) + past, bottom: Math.max(...box.map(({ y }) => y)) + past };
}

/** Where the words go, as places of their edges in the workspace. */
interface Place {
  readonly left?: number;
  readonly right?: number;
  readonly top: number;
}

/** Past the sizes of an opening that slides or is widened, on their side of the wall. */
function besideOpening(plan: Plan, { opening }: Sliding | Widening, view: View, width: number): Place | undefined {
  const sizes = sizesBeside(plan, plan.openings.get(opening), view);
  if (!sizes) return undefined;
  const { towards, isUpright } = sizes;
  // The sign of a piece can be there too.
  const end = add(sizes.end, scale(towards, 2 * SIGN));
  if (isUpright) return { ...(towards.x > 0 ? { left: end.x } : { right: width - end.x }), top: end.y - CARE.height / 2 };
  return { left: Math.max(0, Math.min(width - CARE.width, end.x - CARE.width / 2)), top: Math.max(0, towards.y > 0 ? end.y : end.y - CARE.height) };
}

/** A few words by the pointer: why the plan stops following, what a piece covers now, or what the tool expects. */
export function PointerHint() {
  const state = useEditorState((all) => all);
  const { mode, view } = state;
  const { width, height } = state.size;
  const plan = shownPlan(state);
  const care = coveringToTell(state);
  if (mode.kind === "sliding" || mode.kind === "widening") {
    return care === undefined ? null : <Words text={care} look="care" place={besideOpening(plan, mode, view, width)} />;
  }
  if (mode.kind !== "dragging" && mode.kind !== "splitting" && mode.kind !== "drawing" && mode.kind !== "placing" && mode.kind !== "furnishing" && mode.kind !== "moving-piece" && mode.kind !== "stretching" && mode.kind !== "drawing-step" && mode.kind !== "moving-step") return null;
  if (!mode.pointer) return null;
  const typed = (mode.kind === "drawing" || mode.kind === "drawing-step") && mode.typed !== "" ? `${mode.typed} cm. ` : "";
  const important = mode.reason ?? care;
  const text = important === undefined ? helpFor(mode) : typed + important;
  if (text === undefined) return null;
  const look = mode.reason === undefined ? care && "care" : "reason";
  const size = look === "care" ? CARE : { width: mode.kind === "drawing-step" ? STEP_HINT_WIDTH : HINT_WIDTH, height: HINT_HEIGHT };

  const { x, y } = toScreen(view, mode.pointer);
  // Further away with a tool, to leave the lengths beside the wall readable.
  const isHeld = mode.kind === "dragging" || mode.kind === "moving-step" || mode.kind === "moving-piece" || mode.kind === "stretching";
  const away = isHeld ? { x: 16, y: 20 } : { x: 44, y: 52 };
  const sizes = mode.kind === "placing" ? sizesBeside(plan, plan.openings.get(mode.place?.opening ?? ""), view) : undefined;
  // On the other side of the pointer when there is no room on its right.
  const isOnLeft = x + away.x + size.width > width;
  const past = sizes?.isUpright && sizes.towards.x > 0 !== isOnLeft ? Math.abs(sizes.end.x - x) : 0;
  const sideways = Math.max(away.x, past);
  const isAbove = sizes?.isUpright === false && sizes.towards.y > 0;
  // When a held piece stays behind, the reason is by the pointer.
  const corner = isHeld && look === "reason" ? undefined : cornerOf(state, view);
  const beside: Place | undefined = corner && {
    ...(corner.right + size.width > width ? { right: width - corner.left } : { left: corner.right }),
    top: Math.min(corner.bottom, height - size.height),
  };
  const byPointer: Place = {
    ...(isOnLeft ? { right: width - x + sideways } : { left: x + sideways }),
    top: isAbove ? Math.max(0, y - away.y - size.height) : y + away.y,
  };
  return <Words text={text} look={look} place={beside ?? byPointer} />;
}

export function Words({ text, look, place }: { text: string; look: string | undefined; place: Place | undefined }) {
  return (
    <div className={look === undefined ? "hint" : `hint ${look}`} role="status" style={place}>
      {text}
    </div>
  );
}
