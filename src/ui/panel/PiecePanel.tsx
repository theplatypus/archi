// Settings of the selected piece of furniture: its name, its usual sizes, its sizes and heights, and its angle.
import { LIMITS, PIECE_KINDS, type PieceSize } from "../../core";
import type { PieceSetting } from "../../editor/pieces";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";
import { Reasons } from "./Reasons";
import { SettingField, TextField } from "./SettingField";
import { UsualSizes } from "./UsualSizes";

export function PiecePanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "settings");
  const piece = useEditorState((state) => state.plan.pieces.get(state.piece ?? ""));
  const mode = useEditorState((state) => state.mode);
  if (!isOpen || !piece) return null;
  const { id, kind, name, width, depth, height, aboveFloor, angle } = piece;
  const { name: usual, sizes } = PIECE_KINDS[kind];
  const shared = (setting: PieceSetting) => ({
    typing: mode.kind === "piece-setting" && mode.setting === setting ? mode : undefined,
    onType: (text: string) => editor.typePieceSetting(setting, text),
  });
  const isNow = (size: PieceSize) => size[0] === width && size[1] === depth;
  return (
    <Panel title={name ?? usual} onClose={() => editor.toggleSettings()}>
      <Reasons key={id} of={id} />
      {/* Another piece starts with fields of its own. */}
      <div key={`${id} fields`} className="settings">
        <TextField name="Name" value={name ?? ""} placeholder={usual} maxLength={LIMITS.pieceName.max} {...shared("name")} />
        {sizes.length > 1 && (
          <>
            <h3>Usual sizes</h3>
            <UsualSizes kind={kind} isPressed={isNow} onPick={(size) => editor.setPieceSize(size)} />
          </>
        )}
        <div className="two">
          <SettingField name="Width" value={width} {...shared("width")} />
          <SettingField name="Depth" value={depth} {...shared("depth")} />
          <SettingField name="Height" value={height} {...shared("height")} />
          <SettingField name="Above the floor" value={aboveFloor} {...shared("aboveFloor")} />
          <SettingField name="Angle" unit="°" value={angle} {...shared("angle")} />
        </div>
      </div>
    </Panel>
  );
}
