// The conversation with the user's own agent, on the right of the workspace. See contracts/editor.md of the chat.
import { type RefObject, useEffect, useRef } from "react";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { Edge, useChatWidth } from "./Edge";
import { useGivenFiles } from "./Files";
import { Log } from "./Log";
import { UseLine } from "./Use";
import { Writing } from "./Writing";
import "./chat.css";

export function ChatPanel() {
  const isOpen = useEditorState((state) => state.chat.state !== "closed");
  // Here, so that the next chat has the same width.
  const width = useChatWidth();
  return isOpen ? <Open width={width} /> : null;
}

function Open({ width }: { width: ReturnType<typeof useChatWidth> }) {
  const editor = useEditor();
  const state = useEditorState((all) => all.chat.state);
  const agent = useEditorState((all) => all.chat.agent) ?? "Codex";
  const tellsUse = useEditorState((all) => all.chat.tellsUse);
  const panel = useRef<HTMLElement>(null);
  // Back to where the chat was opened from.
  useEffect(() => () => document.querySelector<HTMLElement>(".top-bar .assistant")?.focus(), []);
  useKeptFocus(panel, tellsUse ? "told" : state);
  const isWriting = state !== "ended" && state !== "missing";
  const { isOver, handlers } = useGivenFiles(isWriting);
  return (
    // Takes the keyboard when its text is clicked, so that Delete doesn't mean the plan.
    <aside className="chat" aria-label="Chat" ref={panel} tabIndex={-1} {...handlers}>
      <Edge {...width} />
      <header>
        <h2>Chat with {agent}</h2>
        <button type="button" className="tool" aria-label="Close the chat" title="Close the chat and disconnect" onClick={() => editor.chat.close()}>
          <Icon name="close" />
        </button>
      </header>
      <Log />
      {isWriting && <Writing />}
      {(state === "ready" || state === "working") && <UseLine />}
      {isOver && <div className="drop">Drop pictures or text files to add them to your message</div>}
    </aside>
  );
}

/**
 * Keeps the keyboard in the chat when what had it is gone, such as the field when the agent stops. The next key would
 * mean the plan otherwise, where Backspace deletes a wall.
 */
function useKeptFocus(panel: RefObject<HTMLElement | null>, shown: string): void {
  const isInside = useRef(false);
  useEffect(() => {
    const follow = ({ target }: Event) => {
      isInside.current = target instanceof Node && panel.current?.contains(target) === true;
    };
    follow({ target: document.activeElement } as unknown as Event);
    document.addEventListener("focusin", follow, true);
    document.addEventListener("pointerdown", follow, true);
    return () => {
      document.removeEventListener("focusin", follow, true);
      document.removeEventListener("pointerdown", follow, true);
    };
  }, [panel]);
  useEffect(() => {
    const isLost = document.activeElement === null || document.activeElement === document.body;
    if (isInside.current && isLost) (panel.current?.querySelector<HTMLElement>(".writing input[type=text]") ?? panel.current)?.focus();
  }, [panel, shown]);
}
