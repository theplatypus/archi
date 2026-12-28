// The field that opens on a size of the selected piece of furniture: its width, its depth, or its distance to a wall.
import type { PiecePart } from "../../editor/pieces";
import { useEditor, useEditorState } from "../useEditor";
import { FIELD_WIDTH, SizeFrame } from "./SizeFrame";
import { besidePiece } from "./place";
import { useLeftEdge } from "./useLeftEdge";

/** With a reason, so that the field covers nothing when one appears. */
const HEIGHT = 132;

const labelOf = (part: PiecePart): string => (part === "width" ? "Width" : part === "depth" ? "Depth" : "Distance to the wall");

export function PieceSizeField() {
  const editor = useEditor();
  const mode = useEditorState((state) => state.mode);
  // As it was before typing, so that the field stays where it is.
  const piece = useEditorState((state) => state.plan.pieces.get(state.piece ?? ""));
  const view = useEditorState((state) => state.view);
  const window = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  if (mode.kind !== "piece-size" || !piece) return null;
  return (
    <SizeFrame
      key={`${piece.id} ${mode.part}`}
      label={labelOf(mode.part)}
      text={mode.text}
      reason={mode.reason}
      place={besidePiece(piece, view, window, leftEdge, FIELD_WIDTH, HEIGHT)}
      onType={(text) => editor.typePieceSize(text)}
    />
  );
}
