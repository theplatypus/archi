// Actions on the selected piece of furniture, next to it.
import { Toolbar } from "radix-ui";
import { calledPiece } from "../../core";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { besidePiece } from "./place";
import { useLeftEdge } from "./useLeftEdge";

export function PieceToolbar() {
  const editor = useEditor();
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const piece = useEditorState((state) => state.plan.pieces.get(state.piece ?? ""));
  const isShown = useEditorState(({ mode }) => mode.kind === "idle");
  if (!piece || !isShown) return null;
  const { x, y } = besidePiece(piece, view, size, leftEdge, BUTTONS * BUTTON + EDGES);
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label={`Selected ${calledPiece(piece).replace(/^the /, "")}`} style={{ left: x, top: y }}>
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deletePiece()}>
        <Icon name="delete" />
      </Toolbar.Button>
    </Toolbar.Root>
  );
}

const BUTTONS = 1;
/** Pixels, as in theme.css. */
const BUTTON = 36;
const EDGES = 8;
