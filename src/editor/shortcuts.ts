// Keyboard shortcuts. ⌘ and Ctrl both work, so that nobody has to think about the computer they are on.
import type { Editor } from "./store";

export type Key = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey">;

/** Saving and opening also work while typing in a field, where the browser would otherwise save the page. */
export const isForFiles = ({ key, metaKey, ctrlKey }: Key): boolean => (metaKey || ctrlKey) && /^[so]$/i.test(key);

/** Returns whether the key was used, in which case the browser shouldn't act on it. */
export function press(editor: Editor, { key, metaKey, ctrlKey, shiftKey }: Key): boolean {
  if (key === "Escape") {
    editor.escape();
    return true;
  }
  if (!metaKey && !ctrlKey) return false;
  switch (key.toLowerCase()) {
    case "s":
      void (shiftKey ? editor.saveAs() : editor.save());
      return true;
    case "o":
      void editor.open();
      return true;
    case "z":
      if (shiftKey) editor.redo();
      else editor.undo();
      return true;
    case "y":
      editor.redo();
      return true;
    default:
      return false;
  }
}
