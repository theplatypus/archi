// The plan, seen from above.
import { useRef } from "react";
import { DEFAULT_ROOM_NAME, type Room, computed, formatArea } from "../../core";
import { shownPlan } from "../../editor/store";
import { type View, toScreen } from "../../editor/view";
import { useEditorState } from "../useEditor";
import { GestureMarks } from "./GestureHints";
import { Handles } from "./Handles";
import { Sizes } from "./Sizes";
import { SplitPreview } from "./SplitPreview";
import { useGestures } from "./useGestures";
import { useView } from "./useView";
import { Walls, pathOf } from "./Walls";

export function Canvas() {
  const canvas = useRef<SVGSVGElement>(null);
  const plan = useEditorState(shownPlan);
  const view = useEditorState((state) => state.view);
  const selection = useEditorState((state) => state.selection);
  const allSizes = useEditorState((state) => state.allSizes);
  const mode = useEditorState((state) => state.mode);
  const cut = mode.kind === "splitting" ? mode.cut : undefined;
  const hasHandles = mode.kind === "idle" || mode.kind === "dragging";
  const { rooms } = computed(plan);
  const { cursor, handlers } = useGestures();
  useView(canvas);
  return (
    <svg
      ref={canvas}
      className={mode.kind === "splitting" ? "canvas aiming" : "canvas"}
      style={{ cursor }}
      role="group"
      aria-label="Floor plan"
      {...handlers}
    >
      <Grid view={view} />
      <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
        {rooms.map((room, i) => (
          <path key={i} className="floor" d={pathOf(room.outline)} />
        ))}
        <Walls plan={plan} selection={selection} />
      </g>
      {rooms.map((room, i) => (
        <RoomLabel key={i} room={room} view={view} />
      ))}
      <Sizes plan={plan} view={view} selection={selection} all={allSizes} except={cut?.wall} />
      {cut && <SplitPreview cut={cut} view={view} />}
      <GestureMarks view={view} />
      {hasHandles && <Handles plan={plan} view={view} selection={selection} />}
    </svg>
  );
}

/** One line per metre, or per 10 metres from far away. */
function Grid({ view }: { view: View }) {
  const step = view.scale * (view.scale < 0.012 ? 10_000 : 1_000);
  return (
    <>
      <defs>
        <pattern id="grid" width={step} height={step} patternUnits="userSpaceOnUse" x={view.x} y={view.y}>
          <path className="grid-line" d={`M0 0H${step}M0 0V${step}`} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />
    </>
  );
}

/** Square pixels under which a room is too small on screen for its name. */
const SMALLEST_NAMED = 3_500;

function RoomLabel({ room, view }: { room: Room; view: View }) {
  if (room.area * view.scale ** 2 < SMALLEST_NAMED) return null;
  const { x, y } = toScreen(view, room.labelAt);
  return (
    <g className="room">
      <text x={x} y={y - 3}>
        {room.name ?? DEFAULT_ROOM_NAME}
      </text>
      <text className="area" x={x} y={y + 15}>
        {formatArea(room.area)}
      </text>
    </g>
  );
}
