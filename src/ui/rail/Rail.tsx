// The categories of the left panel. Decorate and Networks arrive with their first working control.
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";

export function Rail() {
  const editor = useEditor();
  const panel = useEditorState((state) => state.panel);
  return (
    <nav className="card rail" aria-label="Categories">
      <button type="button" aria-pressed={panel === "build"} onClick={() => editor.toggleBuild()}>
        <Icon name="build" />
        Build
      </button>
      <button type="button" aria-pressed={panel === "furnish"} onClick={() => editor.toggleFurnish()}>
        <Icon name="furnish" />
        Furnish
      </button>
    </nav>
  );
}
