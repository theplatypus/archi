// What a user prefers, for all their projects.
import { Dialog } from "radix-ui";
import type { Turning } from "../../editor/solid/viewpoint";
import { useEditor, useEditorState } from "../useEditor";

const WAYS: readonly { value: Turning; name: string; help: string }[] = [
  { value: "home-follows", name: "The home follows the pointer", help: "Drag right, and its near side goes right" },
  { value: "viewpoint-follows", name: "The viewpoint follows the pointer", help: "Drag right, and the home turns the other way" },
];

/** `onClosed` puts the keyboard back where the user was. */
export function Settings({ isOpen, onClose, onClosed }: { isOpen: boolean; onClose: () => void; onClosed: () => void }) {
  const editor = useEditor();
  const { turning } = useEditorState((state) => state.preferences);
  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          className="card dialog preferences"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed();
          }}
        >
          <Dialog.Title>Settings</Dialog.Title>
          <fieldset>
            <legend>Turning the 3D view</legend>
            {WAYS.map(({ value, name, help }) => (
              <label key={value}>
                <input type="radio" name="turning" value={value} checked={turning === value} onChange={() => editor.prefer({ turning: value })} />
                <span>
                  <b>{name}</b>
                  <small>{help}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <p>Kept in this browser, for all your projects.</p>
          <div className="actions">
            <Dialog.Close className="tool primary">Close</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
