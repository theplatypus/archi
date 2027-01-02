// Settings of the shown floor: its name, its heights, where it lies, and deleting it.
import { FLOOR_LIMITS, REASONS, floorName, formatLength, liesAt, usualNameOf } from "../../core";
import type { FloorSetting } from "../../editor/floors";
import { shownHome } from "../../editor/store";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";
import { SettingField, TextField } from "./SettingField";

const WHY_NOT = "why-not-deleted";

export function FloorPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "floor");
  const home = useEditorState((state) => state.home);
  const shown = useEditorState((state) => state.floor);
  const mode = useEditorState((state) => state.mode);
  // Where it lies follows what is being typed.
  const lies = liesAt(useEditorState(shownHome), shown);
  const at = home.floors.findIndex(({ id }) => id === shown);
  const floor = home.floors[at];
  if (!isOpen || !floor) return null;
  const above = home.floors[at + 1];
  const isOnly = home.floors.length === 1;
  const shared = (setting: FloorSetting) => ({
    typing: mode.kind === "floor-setting" && mode.setting === setting ? mode : undefined,
    onType: (text: string) => editor.typeFloorSetting(setting, text),
  });
  return (
    <Panel title="Floor" onClose={() => editor.closeFloorSettings()}>
      {/* Another floor starts with fields of its own. */}
      <div key={shown} className="floor-settings">
        <TextField name="Name" value={floor.name ?? ""} placeholder={usualNameOf(home, shown)} maxLength={FLOOR_LIMITS.name.max} {...shared("name")} />
        <SettingField name="Ceiling height" value={floor.ceiling} {...shared("ceiling")} />
        <SettingField name={above ? `Thickness up to ${floorName(home, above.id)}` : "Thickness up to a floor above"} value={floor.thickness} {...shared("thickness")} />
      </div>
      <p className="lies">
        <span>Lies at</span>
        <b>{lies === 0 ? "0 cm, the ground floor" : `${formatLength(Math.abs(lies))} cm ${lies > 0 ? "above" : "below"} the ground floor`}</b>
      </p>
      <button type="button" className="tool plain wide" disabled={isOnly} aria-describedby={isOnly ? WHY_NOT : undefined} onClick={() => editor.deleteFloor()}>
        Delete this floor
      </button>
      {isOnly && (
        <p id={WHY_NOT} className="why">
          {REASONS["last-floor"]}.
        </p>
      )}
    </Panel>
  );
}
