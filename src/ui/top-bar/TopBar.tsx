import { Toolbar } from "radix-ui";
import { useSyncExternalStore } from "react";
import { computed, formatArea } from "../../core";
import { shownPlan } from "../../editor/store";
import { Icon } from "../Icon";
import { shortcut } from "../shortcut";
import { useEditor, useEditorState } from "../useEditor";
import { AssistantButton } from "./AssistantButton";
import { ProjectMenu } from "./ProjectMenu";

const UNDO = shortcut("Z");
const REDO = shortcut("Z", { shift: true });

export function TopBar() {
  const editor = useEditor();
  const { done, undone } = useSyncExternalStore(editor.subscribe, () => editor.session.history);
  const snap = useEditorState((state) => state.snap);
  const allSizes = useEditorState((state) => state.allSizes);
  const { totalArea } = computed(useEditorState(shownPlan));
  return (
    <Toolbar.Root className="card top-bar" aria-label="Project">
      <ProjectMenu />
      <span className="separator" />
      <Toolbar.Button className="tool" aria-label="Undo" title={`Undo (${UNDO})`} disabled={done.length === 0} onClick={() => editor.undo()}>
        <Icon name="undo" />
      </Toolbar.Button>
      <Toolbar.Button className="tool" aria-label="Redo" title={`Redo (${REDO})`} disabled={undone.length === 0} onClick={() => editor.redo()}>
        <Icon name="redo" />
      </Toolbar.Button>
      <span className="separator" />
      <Toolbar.Button
        className="tool"
        aria-pressed={snap}
        title="Snap to alignments. Hold Alt to turn it off for one gesture."
        onClick={() => editor.toggleSnap()}
      >
        <Icon name="snap" />
        Snap
      </Toolbar.Button>
      <Toolbar.Button
        className="tool"
        aria-pressed={allSizes}
        title="Show every size, or only those of the selected wall"
        onClick={() => editor.toggleSizes()}
      >
        <Icon name="sizes" />
        Sizes
      </Toolbar.Button>
      <span className="separator" />
      <span className="total" title="Total area">
        {formatArea(totalArea)}
      </span>
      <span className="separator" />
      <AssistantButton />
    </Toolbar.Root>
  );
}
