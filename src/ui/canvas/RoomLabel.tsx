// The name and area of a room. Clicking the name opens a field in its place.
import { type KeyboardEvent, useEffect } from "react";
import { DEFAULT_ROOM_NAME, LIMITS, type Plan, type Point, type Room, contains, formatArea } from "../../core";
import { piecesAt } from "../../editor/pieces";
import { type View, toScreen } from "../../editor/view";
import { useEditor, useEditorState } from "../useEditor";
import { useFollowingText } from "../useFollowingText";

/** Square pixels under which a room is too small on screen for its name. */
const SMALLEST_NAMED = 3_500;
const LETTER = 8;

/** The place in the plan of the name under the pointer. */
export function nameAt(target: EventTarget): Point | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-name-x]") : null;
  const { nameX, nameY } = element?.dataset ?? {};
  return nameX && nameY ? { x: Number(nameX), y: Number(nameY) } : undefined;
}

interface RoomLabelProps {
  readonly plan: Plan;
  readonly room: Room;
  readonly view: View;
  /** Place of the name being typed, which the field shows instead. */
  readonly naming: Point | undefined;
}

export function RoomLabel({ plan, room, view, naming }: RoomLabelProps) {
  const { labelAt, outline, area, name = DEFAULT_ROOM_NAME } = room;
  if (area * view.scale ** 2 < SMALLEST_NAMED) return null;
  const { x, y } = toScreen(view, labelAt);
  const xs = outline.map((point) => point.x);
  const most = Math.max(4, Math.floor(((Math.max(...xs) - Math.min(...xs)) * view.scale) / LETTER) - 2);
  const text = name.length > most ? `${name.slice(0, most - 1)}…` : name;
  const half = Math.max(50, (text.length * LETTER) / 2 + 8);
  const isNaming = naming !== undefined && contains(outline, naming);
  return (
    <g className={piecesAt(plan, labelAt).length > 0 ? "room over-piece" : "room"} data-name-x={labelAt.x} data-name-y={labelAt.y}>
      <title>{`${name}. Click to rename`}</title>
      <rect x={x - half} y={y - 21} width={half * 2} height={42} rx={6} />
      {!isNaming && (
        <>
          <text x={x} y={y - 3}>
            {text}
          </text>
          <text className="area" x={x} y={y + 15}>
            {formatArea(area)}
          </text>
        </>
      )}
    </g>
  );
}

/** Enter or clicking elsewhere keeps the name. Escape doesn't. */
export function NameField() {
  const editor = useEditor();
  const mode = useEditorState((state) => state.mode);
  const view = useEditorState((state) => state.view);
  const { input, typed } = useFollowingText(mode.kind === "naming" ? mode.text : "");
  const isOpen = mode.kind === "naming";
  useEffect(() => {
    if (isOpen) input.current?.select();
  }, [isOpen, input]);
  if (!isOpen) return null;
  const { x, y } = toScreen(view, mode.at);
  const onKeyDown = (event: KeyboardEvent) => {
    // Enter may also end a letter that takes several keys, as in Japanese.
    if (event.key === "Enter" && !event.nativeEvent.isComposing) editor.applyName();
  };
  return (
    <input
      ref={input}
      className="name-field"
      type="text"
      autoComplete="off"
      aria-label="Room name"
      placeholder={DEFAULT_ROOM_NAME}
      maxLength={LIMITS.roomName.max}
      style={{ left: x, top: y }}
      value={mode.text}
      onChange={(event) => {
        typed(event.target.value);
        editor.typeName(event.target.value);
      }}
      onKeyDown={onKeyDown}
      onBlur={() => editor.finishTyping()}
    />
  );
}
