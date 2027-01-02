import { Toolbar } from "radix-ui";
import { type ReactNode, useSyncExternalStore } from "react";
import { type Step, computed, formatArea } from "../../core";
import { shownPlan } from "../../editor/store";
import { otherFloorOf } from "../../editor/floors";
import { Icon } from "../Icon";
import { shortcut } from "../shortcut";
import { useEditor, useEditorState } from "../useEditor";
import { AssistantButton } from "./AssistantButton";
import { FloorList } from "./FloorList";
import { ProjectMenu } from "./ProjectMenu";

const UNDO = shortcut("Z");
const REDO = shortcut("Z", { shift: true });

export function TopBar() {
  const editor = useEditor();
  const { done, undone } = useSyncExternalStore(editor.subscribe, () => editor.session.history);
  const snap = useEditorState((state) => state.snap);
  const allSizes = useEditorState((state) => state.allSizes);
  const isSolid = useEditorState((state) => state.shows === "solid");
  const { totalArea } = computed(useEditorState(shownPlan));
  return (
    <Toolbar.Root className="card top-bar" aria-label="Project">
      <ProjectMenu />
      <FloorList />
      <span className="separator" />
      <TimeButton name="Undo" keys={UNDO} step={done.at(-1)} onClick={() => editor.undo()}>
        <Icon name="undo" />
      </TimeButton>
      <TimeButton name="Redo" keys={REDO} step={undone.at(-1)} onClick={() => editor.redo()}>
        <Icon name="redo" />
      </TimeButton>
      <span className="separator" />
      <Toolbar.Button
        className="tool"
        aria-label="Snap"
        aria-pressed={snap}
        title="Snap to alignments. Hold Alt to turn it off for one gesture."
        onClick={() => editor.toggleSnap()}
      >
        <Icon name="snap" />
        <span className="label">Snap</span>
      </Toolbar.Button>
      <Toolbar.Button
        className="tool"
        aria-label="Sizes"
        aria-pressed={allSizes}
        disabled={isSolid}
        title="Show every size, or only those of the selected wall"
        onClick={() => editor.toggleSizes()}
      >
        <Icon name="sizes" />
        <span className="label">Sizes</span>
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

interface TimeButtonProps {
  readonly name: string;
  readonly keys: string;
  /** What it undoes or does again. */
  readonly step: Step | undefined;
  readonly onClick: () => void;
  readonly children: ReactNode;
}

/** Undo or redo, which says what it is about, on which floor if it is another one, and who did it. */
function TimeButton({ name, keys, step, onClick, children }: TimeButtonProps) {
  const home = useEditorState((state) => state.home);
  const shown = useEditorState((state) => state.floor);
  const floor = step && otherFloorOf(step, home, shown);
  const on = floor === undefined ? "" : `, on ${floor}`;
  const by = step?.origin.kind === "agent" ? `, by ${step.origin.name}` : "";
  const text = step ? `${name}: ${step.label}${on}${by} (${keys})` : `${name} (${keys})`;
  return (
    <Toolbar.Button className="tool" aria-label={text} title={text} disabled={!step} onClick={onClick}>
      {children}
    </Toolbar.Button>
  );
}
