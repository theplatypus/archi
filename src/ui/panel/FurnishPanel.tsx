// Furniture by type of room. One click on a piece or on one of its usual sizes takes it.
import { FURNITURE_BY_ROOM, PIECE_KINDS, type PieceKind, type PieceSize, formatLength } from "../../core";
import { SmallSign } from "../canvas/signs";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { NARROW } from "./BuildPanel";
import { Panel } from "./Panel";

export function FurnishPanel() {
  const editor = useEditor();
  const isOpen = useEditorState(({ panel, mode, size }) => panel === "furnish" && !(mode.kind === "furnishing" && size.width <= NARROW));
  const open = useEditorState(({ roomType }) => FURNITURE_BY_ROOM.find(({ room }) => room === roomType));
  if (!isOpen) return null;
  return (
    // Another list starts at its top.
    <Panel key={open?.room} title={open?.room ?? "Furnish"} onClose={() => editor.toggleFurnish()}>
      {open ? (
        <>
          <button type="button" className="tool back" onClick={() => editor.openRoomType(undefined)}>
            <Icon name="back" />
            All rooms
          </button>
          {open.kinds.map((kind) => (
            <Kind key={kind} kind={kind} />
          ))}
        </>
      ) : (
        FURNITURE_BY_ROOM.map(({ room, kinds: [first] }) => (
          <button key={room} type="button" className="choice room-type" onClick={() => editor.openRoomType(room)}>
            <SmallSign kind={room === "Kitchen" ? "sink-unit" : (first ?? "other")} />
            {room}
          </button>
        ))
      )}
    </Panel>
  );
}

function Kind({ kind }: { kind: PieceKind }) {
  const editor = useEditor();
  const taken = useEditorState(({ mode }) => (mode.kind === "furnishing" && mode.pieceKind === kind ? mode.size.join() : undefined));
  const { name, first, sizes } = PIECE_KINDS[kind];
  const write = ([width, depth]: PieceSize, between: string) => `${formatLength(width)}${between}${formatLength(depth)}`;
  // Its depth is only worth reading when it isn't always the same.
  const hasDepths = sizes.some(([, depth]) => depth !== first[1]);
  return (
    <div className="kind">
      <button type="button" className="choice" aria-pressed={taken === first.join()} onClick={() => editor.toggleFurnishing(kind)}>
        <SmallSign kind={kind} />
        {name}
        <small>{write(first, " × ")}</small>
      </button>
      {sizes.length > 1 && (
        <div className="usual" role="group" aria-label={`Usual sizes of ${name}`}>
          {sizes.map((size) => (
            <button
              key={size.join()}
              type="button"
              aria-label={`${name} ${write(size, " by ")} cm`}
              aria-pressed={taken === size.join()}
              onClick={() => editor.toggleFurnishing(kind, size)}
            >
              {hasDepths ? write(size, " × ") : formatLength(size[0])}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
