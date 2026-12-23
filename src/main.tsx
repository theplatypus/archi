import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Editor, hasUnsavedChanges } from "./editor/store";
import { App } from "./ui/App";

const root = document.getElementById("root");
if (!root) throw new Error("The page has no #root element.");

const editor = new Editor();

// The browser then asks before closing, in its own words.
window.addEventListener("beforeunload", (event) => {
  if (hasUnsavedChanges(editor.getState())) event.preventDefault();
});

createRoot(root).render(
  <StrictMode>
    <App editor={editor} />
  </StrictMode>,
);
