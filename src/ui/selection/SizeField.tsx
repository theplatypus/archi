// The field that opens on a size: its length, the side that moves, and whether angles stay.
import { ToggleGroup } from "radix-ui";
import { type FormEvent, useEffect, useRef } from "react";
import { type Sizing, farEnd } from "../../editor/modes";
import { toScreen } from "../../editor/view";
import { useEditor, useEditorState } from "../useEditor";
import { useLeftEdge } from "./useLeftEdge";

export function SizeField() {
  const mode = useEditorState((state) => state.mode);
  if (mode.kind !== "sizing") return null;
  const { wall, side, from, to } = mode.size;
  return <OpenField key={[wall, side, from, to].join(" ")} mode={mode} />;
}

const WIDTH = 256;
/** With a reason, so that the field covers nothing when one appears. */
const HEIGHT = 212;
const AWAY = 18;
/** Kept clear for the top bar and the edges of the window. */
const EDGE = { top: 70, others: 12 };

function OpenField({ mode }: { mode: Sizing }) {
  const editor = useEditor();
  const view = useEditorState((state) => state.view);
  const { width, height } = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);

  const at = toScreen(view, mode.at);
  const isBelow = at.y + AWAY + HEIGHT < height - EDGE.others;
  const left = Math.max(leftEdge, Math.min(width - WIDTH - EDGE.others, at.x - WIDTH / 2));
  const top = Math.max(EDGE.top, Math.min(height - HEIGHT - EDGE.others, isBelow ? at.y + AWAY : at.y - AWAY - HEIGHT));

  const isLevel = Math.abs(mode.direction.x) >= Math.abs(mode.direction.y);
  const far = farEnd(mode.direction);
  const sides = [
    { end: far === "to" ? "from" : "to", name: isLevel ? "Left" : "Up" },
    { end: "both", name: "Both" },
    { end: far, name: isLevel ? "Right" : "Down" },
  ] as const;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    editor.applySize();
  };
  return (
    <form className="card size-field" aria-label="Size" style={{ left, top }} onSubmit={submit}>
      <label className="field">
        <input
          ref={input}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label="Length in centimetres"
          aria-invalid={mode.reason !== undefined}
          value={mode.text}
          onChange={(event) => editor.typeSize({ text: event.target.value })}
        />
        cm
      </label>
      <ToggleGroup.Root
        className="sides"
        type="single"
        aria-label="Side that moves"
        value={mode.moves}
        onValueChange={(value) => {
          const chosen = sides.find((side) => side.end === value);
          if (chosen) editor.typeSize({ moves: chosen.end });
        }}
      >
        {sides.map(({ end, name }) => (
          <ToggleGroup.Item key={end} value={end}>
            {name}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <label className="keep">
        <input type="checkbox" checked={mode.keepAngles} onChange={(event) => editor.typeSize({ keepAngles: event.target.checked })} />
        Keep the angles
      </label>
      {mode.reason && (
        <p className="error" role="alert">
          {mode.reason}.
        </p>
      )}
      <div className="actions">
        <button type="button" className="tool" onClick={() => editor.cancel()}>
          Cancel
        </button>
        <button type="submit" className="tool primary" disabled={mode.reason !== undefined}>
          Apply
        </button>
      </div>
    </form>
  );
}
