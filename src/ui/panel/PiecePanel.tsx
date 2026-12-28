// Settings of the selected piece of furniture. Its sizes can only be read for now.
import { PIECE_KINDS, formatLength } from "../../core";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";
import { Reasons } from "./Reasons";

export function PiecePanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "settings");
  const piece = useEditorState((state) => state.plan.pieces.get(state.piece ?? ""));
  if (!isOpen || !piece) return null;
  const { id, kind, name = PIECE_KINDS[kind].name, width, depth, height, aboveFloor } = piece;
  const sizes = [
    ["Width", width],
    ["Depth", depth],
    ["Height", height],
    ["Height above the floor", aboveFloor],
  ] as const;
  return (
    <Panel title={name} onClose={() => editor.toggleSettings()}>
      <Reasons key={id} of={id} />
      <dl className="facts">
        {sizes.map(([size, length]) => (
          <div key={size}>
            <dt>{size}</dt>
            <dd>{formatLength(length)} cm</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
