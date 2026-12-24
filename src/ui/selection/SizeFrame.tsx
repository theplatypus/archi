// The frame of a field that opens on a size: the value, what else can be chosen, why it isn't possible, and two buttons.
import { ToggleGroup } from "radix-ui";
import { type FormEvent, type ReactNode, useEffect } from "react";
import type { Point } from "../../core";
import { useEditor } from "../useEditor";
import { useFollowingText } from "../useFollowingText";

export const FIELD_WIDTH = 256;

interface SizeFrameProps {
  readonly label: string;
  readonly text: string;
  readonly reason: string | undefined;
  /** Of its top left corner, on screen. */
  readonly place: Point;
  readonly onType: (text: string) => void;
  readonly children?: ReactNode;
}

export function SizeFrame({ label, text, reason, place, onType, children }: SizeFrameProps) {
  const editor = useEditor();
  const { input, typed } = useFollowingText(text);
  useEffect(() => input.current?.select(), [input]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    editor.applySize();
  };
  return (
    <form className="card size-field" aria-label="Size" style={{ left: place.x, top: place.y }} onSubmit={submit}>
      <label className="field">
        <input
          ref={input}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label={`${label} in centimetres`}
          aria-invalid={reason !== undefined}
          value={text}
          onChange={(event) => {
            typed(event.target.value);
            onType(event.target.value);
          }}
        />
        cm
      </label>
      {children}
      {reason && (
        <p className="error" role="alert">
          {reason}.
        </p>
      )}
      <div className="actions">
        <button type="button" className="tool" onClick={() => editor.cancel()}>
          Cancel
        </button>
        <button type="submit" className="tool primary" disabled={reason !== undefined}>
          Apply
        </button>
      </div>
    </form>
  );
}

interface SidesProps<End extends string> {
  /** The end on the left or at the top, both, and the other end. */
  readonly ends: readonly [End, End, End];
  readonly direction: Point;
  readonly value: End;
  readonly onChoose: (end: End) => void;
}

/** Which side moves. */
export function Sides<End extends string>({ ends, direction, value, onChoose }: SidesProps<End>) {
  const names = Math.abs(direction.x) >= Math.abs(direction.y) ? ["Left", "Both", "Right"] : ["Up", "Both", "Down"];
  return (
    <ToggleGroup.Root
      className="sides"
      type="single"
      aria-label="Side that moves"
      value={value}
      onValueChange={(chosen) => {
        const end = ends.find((other) => other === chosen);
        if (end) onChoose(end);
      }}
    >
      {ends.map((end, i) => (
        <ToggleGroup.Item key={end} value={end}>
          {names[i]}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
