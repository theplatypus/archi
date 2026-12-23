// The only dialogs in Archi: unsaved changes, and files that can't be saved or opened.
import { AlertDialog } from "radix-ui";
import { projectName } from "../../editor/store";
import { useEditor, useEditorState } from "../useEditor";

export function ProjectDialogs() {
  const editor = useEditor();
  const notice = useEditorState((state) => state.notice);
  const name = useEditorState(projectName);
  if (!notice) return null;
  const isUnsaved = notice.kind === "unsaved";
  return (
    <AlertDialog.Root open onOpenChange={(isOpen) => !isOpen && void editor.answer("cancel")}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="veil" />
        <AlertDialog.Content className="card dialog">
          <AlertDialog.Title>{isUnsaved ? `Save the changes to ${name}?` : notice.title}</AlertDialog.Title>
          <AlertDialog.Description>
            {isUnsaved ? "They will be lost if you don't save them." : notice.reason}
          </AlertDialog.Description>
          <div className="actions">
            {isUnsaved ? (
              <>
                <AlertDialog.Cancel className="tool">Cancel</AlertDialog.Cancel>
                {/* Plain buttons, because Radix's own would also answer "cancel". */}
                <button type="button" className="tool" onClick={() => void editor.answer("discard")}>
                  Don't save
                </button>
                <button type="button" className="tool primary" onClick={() => void editor.answer("save")}>
                  Save
                </button>
              </>
            ) : (
              <AlertDialog.Cancel className="tool primary">OK</AlertDialog.Cancel>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
