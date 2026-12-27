// The field that opens on the size of a wall: its length, the side that moves, and whether angles stay.
import { type Sizing, farEnd } from "../../editor/modes";
import { toScreen } from "../../editor/view";
import { useEditor, useEditorState } from "../useEditor";
import { FIELD_WIDTH, Sides, SizeFrame } from "./SizeFrame";
import { useLeftEdge } from "./useLeftEdge";

export function SizeField() {
  const mode = useEditorState((state) => state.mode);
  if (mode.kind !== "sizing") return null;
  const { wall, side, from, to } = mode.size;
  return <OpenField key={[wall, side, from, to].join(" ")} mode={mode} />;
}

/** With a reason, so that the field covers nothing when one appears. */
const HEIGHT = 212;
const AWAY = 18;
/** Kept clear for the top bar and the edges of the workspace. */
const EDGE = { top: 70, others: 12 };

function OpenField({ mode }: { mode: Sizing }) {
  const editor = useEditor();
  const view = useEditorState((state) => state.view);
  const { width, height } = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();

  const at = toScreen(view, mode.at);
  const isBelow = at.y + AWAY + HEIGHT < height - EDGE.others;
  const x = Math.max(leftEdge, Math.min(width - FIELD_WIDTH - EDGE.others, at.x - FIELD_WIDTH / 2));
  const y = Math.max(EDGE.top, Math.min(height - HEIGHT - EDGE.others, isBelow ? at.y + AWAY : at.y - AWAY - HEIGHT));

  const far = farEnd(mode.direction);
  return (
    <SizeFrame label="Length" text={mode.text} reason={mode.reason} place={{ x, y }} onType={(text) => editor.typeSize({ text })}>
      <Sides
        ends={[far === "to" ? "from" : "to", "both", far]}
        direction={mode.direction}
        value={mode.moves}
        onChoose={(moves) => editor.typeSize({ moves })}
      />
      <label className="keep">
        <input type="checkbox" checked={mode.keepAngles} onChange={(event) => editor.typeSize({ keepAngles: event.target.checked })} />
        Keep the angles
      </label>
    </SizeFrame>
  );
}
