// Actions on the selected door, window or plain opening, next to it.
import { Toolbar } from "radix-ui";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { HEIGHT, besideOpening } from "./place";
import { useLeftEdge } from "./useLeftEdge";

const NAMES = { door: "door", window: "window", plain: "opening" } as const;

export function OpeningToolbar() {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const opening = useEditorState((state) => state.plan.openings.get(state.opening ?? ""));
  const isIdle = useEditorState(({ mode }) => mode.kind === "idle");
  if (!opening || !isIdle) return null;
  const { x, y } = besideOpening(plan, opening, view, size, leftEdge, { along: opening.at, width: WIDTH, height: HEIGHT });
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label={`Selected ${NAMES[opening.kind]}`} style={{ left: x, top: y }}>
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deleteOpening()}>
        <Icon name="delete" />
      </Toolbar.Button>
    </Toolbar.Root>
  );
}

/** One button and the edges. */
const WIDTH = 44;
