// The conversation with the user's own agent, on the right of the workspace. See contracts/editor.md of the chat.
import { type RefObject, useEffect, useRef } from "react";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { Edge, useChatWidth } from "./Edge";
import { Log } from "./Log";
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
  const panel = useRef<HTMLElement>(null);
  // Back to where the chat was opened from.
  useEffect(() => () => document.querySelector<HTMLElement>(".top-bar .assistant")?.focus(), []);
  useKeptFocus(panel, state);
  return (
    // Takes the keyboard when its text is clicked, so that Delete doesn't mean the plan.
    <aside className="chat" aria-label="Chat" ref={panel} tabIndex={-1}>
      <Edge {...width} />
      <header>
        <h2>Chat with {agent}</h2>
        <button type="button" className="tool" aria-label="Close the chat" title="Close the chat and disconnect" onClick={() => editor.chat.close()}>
          <Icon name="close" />
        </button>
      </header>
      <Log />
      {state !== "ended" && state !== "missing" && <Writing />}
    </aside>
  );
}

/**
 * Keeps the keyboard in the chat when what had it is gone, such as the field when the agent stops. The next key would
 * mean the plan otherwise, where Backspace deletes a wall.
 */
function useKeptFocus(panel: RefObject<HTMLElement | null>, state: string): void {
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
    if (isInside.current && isLost) (panel.current?.querySelector<HTMLElement>(".writing input") ?? panel.current)?.focus();
  }, [panel, state]);
}
