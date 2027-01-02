// Settings of the selected door, window or plain opening.
import { ToggleGroup } from "radix-ui";
import { type Window, aboveFloorOf, waysOf } from "../../core";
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

/** With their signs, as on the plan. What moves is in thin lines. */
const WAYS = [
  { type: "single", name: "One leaf", still: "M3 5h18v3H3zM4 8v13", moves: "M4 21A13 13 0 0 0 20 8" },
  { type: "double", name: "Two leaves", still: "M3 5h18v3H3zM4 8v8M20 8v8", moves: "M4 16a8 8 0 0 0 8-8 8 8 0 0 0 8 8" },
  { type: "sliding", name: "Sliding", still: "M3 6h11v3H3zM10 9h11v3H10z", moves: "M19 17H6M9 14.500 6 17l3 2.500" },
  { type: "tilting", name: "Tilting", still: "M3 5h18v3H3z", moves: "m4 8 3 9h10l3-9" },
  { type: "fixed", name: "Fixed", still: "M3 9h18v6H3zM3 12h18", moves: "" },
] as const;

export function OpeningPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "settings");
  const plan = useEditorState((state) => state.plan);
  const opening = useEditorState((state) => state.plan.openings.get(state.opening ?? ""));
  const mode = useEditorState((state) => state.mode);
  if (!isOpen || !opening) return null;
  const aboveFloor = aboveFloorOf(plan, opening);
  // Doors nearly always stand on the floor. Only one that doesn't shows its height, and keeps the field while it is typed.
  const hasHeight = opening.kind === "window" || opening.bottom !== 0 || aboveFloor !== 0 || (mode.kind === "opening-setting" && mode.setting === "aboveFloor");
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
            if (chosen) editor.setOpeningType(chosen.type);
          }}
        >
          {TYPES.map(({ type, name }) => (
            <ToggleGroup.Item key={type} value={type}>
              {name}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}
      {opening.kind === "window" && <HowItOpens window={opening} />}
      {field("width", "Width", opening.width)}
      {field("height", "Height", opening.height)}
      {hasHeight && field("aboveFloor", "Height above the floor", aboveFloor)}
      <Reasons key={opening.id} of={opening.id} />
    </Panel>
  );
}

function HowItOpens({ window }: { window: Window }) {
  const editor = useEditor();
  return (
    <>
      <ToggleGroup.Root
        className="shapes ways"
        type="single"
        aria-label="How it opens"
        value={window.type}
        onValueChange={(value) => {
          const chosen = WAYS.find(({ type }) => type === value);
          if (chosen) editor.setOpeningType(chosen.type);
        }}
      >
        {WAYS.map(({ type, name, still, moves }) => (
          <ToggleGroup.Item key={type} value={type}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d={still} />
              <path className={type === "tilting" ? "moves dashed" : "moves"} d={moves} />
            </svg>
            {name}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      {waysOf(window).alsoTilts && (
        <label className="keep">
          <input type="checkbox" checked={window.alsoTilts} onChange={(event) => editor.setAlsoTilts(event.target.checked)} />
          Also tilts
        </label>
      )}
    </>
  );
}
