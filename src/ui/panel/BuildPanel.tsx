import { THICKNESS, formatLength } from "../../core";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";

const TOOLS = [
  { kind: "wall", name: "Wall" },
  { kind: "partition", name: "Partition" },
] as const;

const SHAPES = [
  { shape: "rectangle", name: "Rectangle" },
  { shape: "l-shape", name: "L-shape" },
  { shape: "blank", name: "Blank" },
] as const;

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
      {TOOLS.map(({ kind, name }) => (
        <button key={kind} type="button" className="choice" aria-pressed={drawn === kind} onClick={() => editor.toggleDrawing(kind)}>
          <Icon name={kind} />
          {name}
          <small>{formatLength(THICKNESS[kind])} cm</small>
        </button>
      ))}
      <h3 id="start-again">Start again from</h3>
      <div className="shapes" role="group" aria-labelledby="start-again">
        {SHAPES.map(({ shape, name }) => (
          <button key={shape} type="button" onClick={() => editor.startAgain(shape)}>
            <Icon name={shape} />
            {name}
          </button>
        ))}
      </div>
    </aside>
  );
}
