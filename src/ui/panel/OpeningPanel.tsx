// Settings of the selected door, window or plain opening.
import { ToggleGroup } from "radix-ui";
import type { OpeningSetting } from "../../editor/openings";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";
import { Reasons } from "./Reasons";
import { SettingField } from "./SettingField";

const TITLES = { door: "Door", window: "Window", plain: "Opening" } as const;

const TYPES = [
  { type: "single", name: "Single" },
  { type: "double", name: "Double" },
  { type: "sliding", name: "Sliding" },
] as const;

export function OpeningPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "settings");
  const opening = useEditorState((state) => state.plan.openings.get(state.opening ?? ""));
  const mode = useEditorState((state) => state.mode);
  if (!isOpen || !opening) return null;
  const field = (setting: OpeningSetting, name: string, value: number) => (
    <SettingField
      key={`${opening.id} ${setting}`}
      name={name}
      value={value}
      typing={mode.kind === "opening-setting" && mode.setting === setting ? mode : undefined}
      onType={(text) => editor.typeSetting(setting, text)}
    />
  );
  return (
    <Panel title={TITLES[opening.kind]} onClose={() => editor.toggleSettings()}>
      {opening.kind === "door" && (
        <ToggleGroup.Root
          className="sides"
          type="single"
          aria-label="Type of door"
          value={opening.type}
          onValueChange={(value) => {
            const chosen = TYPES.find(({ type }) => type === value);
            if (chosen) editor.setDoorType(chosen.type);
          }}
        >
          {TYPES.map(({ type, name }) => (
            <ToggleGroup.Item key={type} value={type}>
              {name}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}
      {field("width", "Width", opening.width)}
      {field("height", "Height", opening.height)}
      {opening.kind === "window" && field("aboveFloor", "Height above the floor", opening.aboveFloor)}
      <Reasons key={opening.id} of={opening.id} />
    </Panel>
  );
}
