// One size in a panel of settings. The plan shows it while it is typed, and leaving the field keeps it.
import type { KeyboardEvent } from "react";
import { toCentimetres } from "../../editor/modes";
import { useEditor } from "../useEditor";

interface SettingFieldProps {
  readonly name: string;
  /** In millimetres. */
  readonly value: number;
  /** What is being typed in this field, and why it isn't possible. */
  readonly typing: { readonly text: string; readonly reason?: string } | undefined;
  readonly onType: (text: string) => void;
}

export function SettingField({ name, value, typing, onType }: SettingFieldProps) {
  const editor = useEditor();
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    editor.applySetting();
    event.currentTarget.select();
  };
  return (
    <>
      <label className="setting">
        {name}
        <span className="field">
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-label={`${name} in centimetres`}
            aria-invalid={typing?.reason !== undefined}
            value={typing?.text ?? toCentimetres(value)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => onType(event.target.value)}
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
    </>
  );
}
