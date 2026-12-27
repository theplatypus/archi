// Archi as it is, with the chat beside it.
import { createRoot } from "react-dom/client";
import { Editor, hasUnsavedChanges } from "../../src/editor/store";
import { App } from "../../src/ui/App";
import { EditorContext } from "../../src/ui/useEditor";
import { Chat } from "./Chat";

const root = document.getElementById("root");
if (!root) throw new Error("The page has no #root element.");
const editor = new Editor();
window.addEventListener("beforeunload", (event) => {
  if (hasUnsavedChanges(editor.getState())) event.preventDefault();
});
createRoot(root).render(
  <>
    <App editor={editor} />
    <EditorContext value={editor}>
      <Chat />
    </EditorContext>
  </>,
);
