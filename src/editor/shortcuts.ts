// Keyboard shortcuts. ⌘ and Ctrl both work, so that nobody has to think about the computer they are on.
import type { Editor } from "./store";

export type Key = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey"> & Partial<Pick<KeyboardEvent, "code">>;

/** Saving and opening also work while typing in a field, where the browser would otherwise save the page. */
export const isForFiles = ({ key, metaKey, ctrlKey }: Key): boolean => (metaKey || ctrlKey) && /^[so]$/i.test(key);

/** On a French keyboard, digits need Shift. The keys that carry them are enough here. */
const lengthKey = ({ key, code = "" }: Key) => (/^[\d.,]$/.test(key) ? key : /^Digit(\d)$/.exec(code)?.[1]);

/** Returns whether the key was used, in which case the browser shouldn't act on it. */
export function press(editor: Editor, pressed: Key): boolean {
  const { key, metaKey, ctrlKey, shiftKey } = pressed;
  if (key === "Escape") {
    editor.escape();
    return true;
  }
  if (!metaKey && !ctrlKey) {
    if (editor.isTypingLength) return pressLength(editor, pressed);
    const { mode, selection, opening, piece, step } = editor.getState();
    if ((key !== "Delete" && key !== "Backspace") || mode.kind !== "idle") return false;
    if (piece !== undefined) editor.deletePiece();
    else if (opening !== undefined) editor.deleteOpening();
    else if (step) editor.deleteStep();
    else if (selection.length > 0) editor.deleteWalls();
    else return false;
    return true;
  }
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

function pressLength(editor: Editor, pressed: Key): boolean {
  const typed = lengthKey(pressed);
  if (typed !== undefined) editor.typeLength((text) => text + typed);
  else if (pressed.key === "Backspace") editor.typeLength((text) => text.slice(0, -1));
  else if (pressed.key === "Enter") editor.enterLength();
  else return false;
  return true;
}
