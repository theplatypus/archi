// Settings of the selected wall.
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";
import { SettingField } from "./SettingField";

export function WallPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "settings");
  const [selected] = useEditorState((state) => state.selection);
  const wall = useEditorState((state) => state.plan.walls.get(selected ?? ""));
  const mode = useEditorState((state) => state.mode);
  if (!isOpen || !wall) return null;
  return (
    <Panel title={wall.kind === "wall" ? "Wall" : "Partition"} onClose={() => editor.toggleSettings()}>
      <SettingField
        key={wall.id}
        name="Thickness"
        value={wall.thickness}
        typing={mode.kind === "thickness" ? mode : undefined}
        onType={(text) => editor.typeThickness(text)}
      />
    </Panel>
  );
}
