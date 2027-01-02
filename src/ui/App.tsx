// The fixed zones of design/README.md.
import { useEffect } from "react";
import { isForFiles, press } from "../editor/shortcuts";
import type { Editor } from "../editor/store";
import { ONLINE } from "../online";
import { AssistantPanel } from "./panel/AssistantPanel";
import { BuildPanel } from "./panel/BuildPanel";
import { FloorPanel } from "./panel/FloorPanel";
import { FurnishPanel } from "./panel/FurnishPanel";
import { LevelPanel } from "./panel/LevelPanel";
import { OpeningPanel } from "./panel/OpeningPanel";
import { PiecePanel } from "./panel/PiecePanel";
import { WallPanel } from "./panel/WallPanel";
import { Rail } from "./rail/Rail";
import { ChatPanel } from "./chat/ChatPanel";
import { Canvas } from "./canvas/Canvas";
import { PointerHint } from "./canvas/GestureHints";
import { News } from "./canvas/News";
import { NameField } from "./canvas/RoomLabel";
import { OpeningToolbar } from "./selection/OpeningToolbar";
import { OpeningSizeField } from "./selection/OpeningSizeField";
import { PieceSizeField } from "./selection/PieceSizeField";
import { PieceToolbar } from "./selection/PieceToolbar";
import { SizeField } from "./selection/SizeField";
import { StepSizeField } from "./selection/StepSizeField";
import { StepToolbar } from "./selection/StepToolbar";
import { WallToolbar } from "./selection/WallToolbar";
import { SolidView } from "./solid/SolidView";
import { ProjectDialogs } from "./top-bar/ProjectDialogs";
import { TooSmall } from "./TooSmall";
import { TopBar } from "./top-bar/TopBar";
import { EditorContext, useEditorState } from "./useEditor";
import { Scale } from "./view-bar/Scale";
import { ViewBar } from "./view-bar/ViewBar";
import "./theme.css";

export function App({ editor }: { editor: Editor }) {
  return (
    <EditorContext value={editor}>
      {ONLINE ? (
        <TooSmall>
          <Workspace editor={editor} />
        </TooSmall>
      ) : (
        <Workspace editor={editor} />
      )}
    </EditorContext>
  );
}

function Workspace({ editor }: { editor: Editor }) {
  const shows = useEditorState((state) => state.shows);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      // Already used, for example by Escape closing a menu.
      if (event.defaultPrevented) return;
      // In the chat, only the file keys mean the plan.
      const isInChat = event.target instanceof Element && event.target.closest(".chat") !== null;
      if (isInChat && !isForFiles(event)) return;
      const isInDialog = event.target instanceof Element && event.target.closest("[role=dialog]") !== null;
      if (isInDialog || editor.getState().notice) {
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
    <>
      <div className="workspace">
        {shows === "plan" ? <Canvas /> : <SolidView />}
        <TopBar />
        <Rail />
        <BuildPanel />
        <FurnishPanel />
        <WallPanel />
        <OpeningPanel />
        <PiecePanel />
        <LevelPanel />
        <FloorPanel />
        <AssistantPanel />
        <ViewBar />
        <Scale />
        <WallToolbar />
        <OpeningToolbar />
        <PieceToolbar />
        <StepToolbar />
        <SizeField />
        <OpeningSizeField />
        <PieceSizeField />
        <StepSizeField />
        <NameField />
        <PointerHint />
        <News />
      </div>
      {!ONLINE && <ChatPanel />}
      <ProjectDialogs />
    </>
  );
}
