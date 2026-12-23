import { THICKNESS, formatLength } from "../../core";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";

/** Up to this width, the panel gives its place to the plan while drawing. */
const NARROW = 1_100;

export function BuildPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "build");
  const drawn = useEditorState((state) => (state.mode.kind === "drawing" ? state.mode.wallKind : undefined));
  const isNarrow = useEditorState((state) => state.size.width <= NARROW);
  if (!isOpen || (drawn && isNarrow)) return null;
  return (
    <aside className="card panel" aria-label="Build">
      <header>
        <h2>Build</h2>
        <button type="button" className="tool" aria-label="Close" onClick={() => editor.toggleBuild()}>
          <Icon name="close" />
        </button>
      </header>
      <button type="button" className="choice" aria-pressed={drawn === "partition"} onClick={() => editor.toggleDrawing("partition")}>
        <Icon name="partition" />
        Partition
        <small>{formatLength(THICKNESS.partition)} cm</small>
      </button>
    </aside>
  );
}
