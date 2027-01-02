// Settings of the selected level: its height, and what follows from it.
import { DEFAULT_ROOM_NAME, ceilingAbove, formatArea, formatLength, levelAt } from "../../core";
import { shownCeiling, shownPlan } from "../../editor/store";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";
import { SettingField } from "./SettingField";

export function LevelPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "level");
  const at = useEditorState((state) => state.level);
  const plan = useEditorState((state) => state.plan);
  const shown = useEditorState(shownPlan);
  const ceiling = useEditorState(shownCeiling);
  const mode = useEditorState((state) => state.mode);
  const level = isOpen && at ? levelAt(plan, at) : undefined;
  // What follows from the height does so while it is typed.
  const now = level && at && levelAt(shown, at);
  if (!level || !now) return null;
  return (
    <Panel title={`Level in ${level.room.name ?? DEFAULT_ROOM_NAME}`} onClose={() => editor.closeLevel()}>
      <div className="level-settings">
        <SettingField name="Height" value={level.height} isSigned ready={at} typing={mode.kind === "level-setting" ? mode : undefined} onType={(text) => editor.typeHeight(text)} />
        <p>From the main height of this floor. Type -30 for 30 cm lower.</p>
      </div>
      <p className="lies">
        <span>Up to the ceiling</span>
        <b>{formatLength(ceilingAbove(now, ceiling) - now.height)} cm</b>
      </p>
      <p className="lies">
        <span>Area</span>
        <b>{formatArea(now.area)}</b>
      </p>
    </Panel>
  );
}
