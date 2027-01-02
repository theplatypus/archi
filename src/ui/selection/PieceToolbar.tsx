// Actions on the selected piece of furniture, next to it.
import { Toolbar } from "radix-ui";
import { calledPiece } from "../../core";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { besidePiece } from "./place";
import { useLeftEdge } from "./useLeftEdge";
import { useSolidPlace } from "./useSolidPlace";

export function PieceToolbar() {
  const editor = useEditor();
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const placeIt = useSolidPlace();
  const piece = useEditorState((state) => state.plan.pieces.get(state.piece ?? ""));
  const panel = useEditorState((state) => state.panel);
  const refused = useEditorState((state) => state.refused);
  const isShown = useEditorState(({ mode }) => mode.kind === "idle" || mode.kind === "piece-setting" || mode.kind === "floor-setting");
  if (!piece || !isShown) return null;
  const width = BUTTONS * BUTTON + EDGES;
  const place = placeIt(width, leftEdge, () => besidePiece(piece, view, size, leftEdge, width));
  if (!place) return null;
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label={`Selected ${calledPiece(piece).replace(/^the /, "")}`} style={{ left: place.x, top: place.y }}>
      <Toolbar.Button className="tool" aria-label="Settings" title="Settings" aria-pressed={panel === "settings"} onClick={() => editor.toggleSettings()}>
        <Icon name="settings" />
      </Toolbar.Button>
      <Toolbar.Button className="tool" aria-label="Turn by a quarter" title="Turn by a quarter" onClick={() => editor.turnPiece()}>
        <Icon name="turn" />
      </Toolbar.Button>
      <Toolbar.Button className="tool" aria-label="Copy" title="Copy" onClick={() => editor.copyPiece()}>
        <Icon name="copy" />
      </Toolbar.Button>
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deletePiece()}>
        <Icon name="delete" />
      </Toolbar.Button>
      <span className="refused-click" role="status">
        {refused && <span className="hint reason">{refused.reason}</span>}
      </span>
    </Toolbar.Root>
  );
}

const BUTTONS = 4;
/** Pixels, as in theme.css. */
const BUTTON = 36;
const EDGES = 8;
