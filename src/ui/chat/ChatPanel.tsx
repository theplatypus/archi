// The conversation with the user's own agent, on the right of the workspace. See contracts/editor.md of the chat.
import { useEffect, useRef } from "react";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { Log } from "./Log";
import { Writing } from "./Writing";
import "./chat.css";

export function ChatPanel() {
  const isOpen = useEditorState((state) => state.chat.state !== "closed");
  return isOpen ? <Open /> : null;
}

function Open() {
  const editor = useEditor();
  const state = useEditorState((all) => all.chat.state);
  const agent = useEditorState((all) => all.chat.agent) ?? "Codex";
  const panel = useRef<HTMLElement>(null);
  // Back to where the chat was opened from.
  useEffect(() => () => document.querySelector<HTMLElement>(".top-bar .assistant")?.focus(), []);
  return (
    <aside className="chat" aria-label="Chat" ref={panel}>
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
