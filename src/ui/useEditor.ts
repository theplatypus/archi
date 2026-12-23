import { createContext, useContext, useSyncExternalStore } from "react";
import type { Editor, EditorState } from "../editor/store";

export const EditorContext = createContext<Editor | undefined>(undefined);

export function useEditor(): Editor {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("There is no EditorContext around this component.");
  return editor;
}

/** Reads one part of the editor's state. Pick a part as it is stored: a new object each time would never settle. */
export function useEditorState<Part>(pick: (state: EditorState) => Part): Part {
  const editor = useEditor();
  return useSyncExternalStore(editor.subscribe, () => pick(editor.getState()));
}
