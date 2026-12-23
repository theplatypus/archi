// Settings of the selected wall. The plan shows the thickness while it is typed.
import type { KeyboardEvent } from "react";
import { toCentimetres } from "../../editor/modes";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";

export function WallPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "wall");
  const [selected] = useEditorState((state) => state.selection);
  const wall = useEditorState((state) => state.plan.walls.get(selected ?? ""));
  const mode = useEditorState((state) => state.mode);
  if (!isOpen || !wall) return null;
  const typing = mode.kind === "thickness" ? mode : undefined;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    editor.applyThickness();
    event.currentTarget.select();
  };
  return (
    <Panel title={wall.kind === "wall" ? "Wall" : "Partition"} onClose={() => editor.toggleSettings()}>
      <label className="thickness">
        Thickness
        <span className="field">
          <input
            key={wall.id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-label="Thickness in centimetres"
            aria-invalid={typing?.reason !== undefined}
            value={typing?.text ?? toCentimetres(wall.thickness)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => editor.typeThickness(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={() => editor.finishTyping()}
          />
          cm
        </span>
      </label>
      {typing?.reason && (
        <p className="error" role="alert">
          {typing.reason}.
        </p>
      )}
    </Panel>
  );
}
