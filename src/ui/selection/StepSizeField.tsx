// The field that opens on a distance between the selected step and a wall.
import { add, scale } from "../../core";
import { gapOf } from "../../editor/steps";
import { toScreen } from "../../editor/view";
import { useEditor, useEditorState } from "../useEditor";
import { FIELD_WIDTH, SizeFrame } from "./SizeFrame";
import { keepInside } from "./place";
import { useLeftEdge } from "./useLeftEdge";

/** With a reason, so that the field covers nothing when one appears. */
const HEIGHT = 132;
const AWAY = 18;

export function StepSizeField() {
  const editor = useEditor();
  const mode = useEditorState((state) => state.mode);
  // As it was before typing, so that the field stays where it is.
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const window = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const gap = mode.kind === "step-size" ? gapOf(plan, mode) : undefined;
  if (mode.kind !== "step-size" || !gap) return null;
  const { x, y } = toScreen(view, add(gap.from, scale(gap.towards, gap.length / 2)));
  return (
    <SizeFrame
      key={`${mode.step} ${mode.line} ${mode.side}`}
      label="Distance to the wall"
      text={mode.text}
      reason={mode.reason}
      place={keepInside({ x: x - FIELD_WIDTH / 2, y: y + AWAY }, FIELD_WIDTH, window, leftEdge, HEIGHT)}
      onType={(text) => editor.typeStepSize(text)}
    />
  );
}
