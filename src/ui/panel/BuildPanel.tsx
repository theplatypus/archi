import { THICKNESS, USUAL_SIZES, USUAL_STEP, formatLength } from "../../core";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";

const TOOLS = [
  { kind: "wall", name: "Wall" },
  { kind: "partition", name: "Partition" },
] as const;

const OPENINGS = [
  { kind: "door", name: "Door" },
  { kind: "window", name: "Window" },
  { kind: "plain", name: "Opening" },
] as const;

const SHAPES = [
  { shape: "rectangle", name: "Rectangle" },
  { shape: "l-shape", name: "L-shape" },
  { shape: "blank", name: "Blank" },
] as const;

/** Up to this width, the panel gives its place to the plan while drawing or placing. */
export const NARROW = 1_100;

export function BuildPanel() {
  const editor = useEditor();
  const isOpen = useEditorState((state) => state.panel === "build");
  const drawn = useEditorState((state) => (state.mode.kind === "drawing" ? state.mode.wallKind : undefined));
  const placed = useEditorState((state) => (state.mode.kind === "placing" ? state.mode.openingKind : undefined));
  const isDrawingStep = useEditorState((state) => state.mode.kind === "drawing-step");
  const isNarrow = useEditorState((state) => state.size.width <= NARROW);
  if (!isOpen || ((drawn ?? placed ?? isDrawingStep) && isNarrow)) return null;
  return (
    <Panel title="Build" onClose={() => editor.toggleBuild()}>
      {TOOLS.map(({ kind, name }) => (
        <button key={kind} type="button" className="choice" aria-pressed={drawn === kind} onClick={() => editor.toggleDrawing(kind)}>
          <Icon name={kind} />
          {name}
          <small>{formatLength(THICKNESS[kind])} cm</small>
        </button>
      ))}
      <button type="button" className="choice" title="Divide a room into parts at different heights" aria-pressed={isDrawingStep} onClick={() => editor.toggleDrawingStep()}>
        <Icon name="step" />
        Level step
        <small>{formatLength(USUAL_STEP)} cm</small>
      </button>
      {OPENINGS.map(({ kind, name }) => (
        <button key={kind} type="button" className="choice" aria-pressed={placed === kind} onClick={() => editor.togglePlacing(kind)}>
          <Icon name={kind} />
          {name}
          <small>{formatLength(USUAL_SIZES[kind].width)} cm</small>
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
    </Panel>
  );
}
