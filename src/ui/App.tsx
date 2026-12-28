// The fixed zones of design/README.md.
import { useEffect } from "react";
import { isForFiles, press } from "../editor/shortcuts";
import type { Editor } from "../editor/store";
import { AssistantPanel } from "./panel/AssistantPanel";
import { BuildPanel } from "./panel/BuildPanel";
import { OpeningPanel } from "./panel/OpeningPanel";
import { WallPanel } from "./panel/WallPanel";
import { Rail } from "./rail/Rail";
import { ChatPanel } from "./chat/ChatPanel";
import { Canvas } from "./canvas/Canvas";
import { PointerHint } from "./canvas/GestureHints";
import { News } from "./canvas/News";
import { NameField } from "./canvas/RoomLabel";
import { OpeningToolbar } from "./selection/OpeningToolbar";
import { OpeningSizeField } from "./selection/OpeningSizeField";
import { SizeField } from "./selection/SizeField";
import { WallToolbar } from "./selection/WallToolbar";
import { ProjectDialogs } from "./top-bar/ProjectDialogs";
import { TopBar } from "./top-bar/TopBar";
import { EditorContext } from "./useEditor";
import { Scale } from "./view-bar/Scale";
import { ViewBar } from "./view-bar/ViewBar";
import "./theme.css";

/** `startChat` is only for the prototype in prototype/acp-chat, which has a chat of its own. */
export function App({ editor, startChat = () => editor.chat.open() }: { editor: Editor; startChat?: () => void }) {
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      // Already used, for example by Escape closing a menu.
      if (event.defaultPrevented) return;
      // In the chat, only the file keys mean the plan.
      const isInChat = event.target instanceof Element && event.target.closest(".chat") !== null;
      if (isInChat && !isForFiles(event)) return;
      if (editor.getState().notice) {
        if (isForFiles(event)) event.preventDefault();
        return;
      }
      // In a text field, everything but Escape and the file keys belongs to the field, undo included.
      const isTyping = event.target instanceof HTMLInputElement && event.target.type === "text";
      if (isTyping && event.key !== "Escape" && !isForFiles(event)) return;
      if (press(editor, event)) event.preventDefault();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [editor]);
  // The browser would open the file in place of Archi. The chat takes those that are dropped on it first.
  useEffect(() => {
    const ignore = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);
  return (
    <EditorContext value={editor}>
      <div className="workspace">
        <Canvas />
        <TopBar />
        <Rail />
        <BuildPanel />
        <WallPanel />
        <OpeningPanel />
        <AssistantPanel startChat={startChat} />
        <ViewBar />
        <Scale />
        <WallToolbar />
        <OpeningToolbar />
        <SizeField />
        <OpeningSizeField />
        <NameField />
        <PointerHint />
        <News />
      </div>
      <ChatPanel />
      <ProjectDialogs />
    </EditorContext>
  );
}
