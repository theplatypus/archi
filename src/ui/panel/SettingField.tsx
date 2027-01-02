// One value in a panel of settings. The plan shows it while it is typed, and leaving the field keeps it.
import { type KeyboardEvent, useEffect } from "react";
import { toCentimetres } from "../../editor/modes";
import { toDegrees } from "../../editor/pieces";
import { useEditor } from "../useEditor";
import { useFollowingText } from "../useFollowingText";

/** What is being typed in a field, and why it isn't possible. */
type Typing = { readonly text: string; readonly reason?: string } | undefined;

interface SettingFieldProps {
  readonly name: string;
  /** In millimetres, or in degrees. */
  readonly value: number;
  readonly unit?: "cm" | "°";
  /** Whether it can be below 0. The keys of a phone for numbers have no minus sign. */
  readonly isSigned?: boolean;
  /** Another object each time that the field is to be ready for typing. */
  readonly ready?: object | undefined;
  readonly typing: Typing;
  readonly onType: (text: string) => void;
}

export function SettingField({ name, value, unit = "cm", isSigned = false, ready, typing, onType }: SettingFieldProps) {
  const label = `${name} in ${unit === "cm" ? "centimetres" : "degrees"}`;
  return <TextField name={name} label={label} value={unit === "cm" ? toCentimetres(value) : toDegrees(value)} unit={unit} isSigned={isSigned} ready={ready} typing={typing} onType={onType} />;
}

interface TextFieldProps {
  readonly name: string;
  /** For screen readers, when it says more than the name. */
  readonly label?: string;
  readonly value: string;
  /** Without it, any text can be typed. */
  readonly unit?: string;
  readonly placeholder?: string;
  readonly maxLength?: number;
  readonly isSigned?: boolean;
  readonly ready?: object | undefined;
  readonly typing: Typing;
  readonly onType: (text: string) => void;
}

export function TextField({ name, label = name, value, unit, placeholder, maxLength, isSigned = false, ready, typing, onType }: TextFieldProps) {
  const editor = useEditor();
  const text = typing?.text ?? value;
  const { input, typed } = useFollowingText(text);
  useEffect(() => {
    if (!ready) return;
    input.current?.focus();
    input.current?.select();
  }, [ready, input]);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter may also end a letter that takes several keys, as in Japanese.
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    editor.applySetting();
    event.currentTarget.select();
  };
  return (
    <>
      <label className="setting">
        {name}
        <span className="field">
          <input
            ref={input}
            type="text"
            inputMode={unit === undefined || isSigned ? "text" : "decimal"}
            autoComplete="off"
            aria-label={label}
            aria-invalid={typing?.reason !== undefined}
            placeholder={placeholder}
            maxLength={maxLength}
            value={text}
            onFocus={(event) => event.target.select()}
            onMouseDown={(event) => {
              // Safari puts the cursor where the pointer is, after the focus, and what is typed would be added to the old value.
              if (document.activeElement === event.currentTarget || event.button !== 0) return;
              event.preventDefault();
              event.currentTarget.focus();
            }}
            onChange={(event) => {
              typed(event.target.value);
              onType(event.target.value);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => editor.finishTyping()}
          />
          {unit}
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
