// Connects an assistant to the open plan, and shows what it may do. See contracts/editor.md of the MCP server.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type Permission, isOlder } from "../../bridge/messages";
import type { Connection } from "../../editor/assistant";
import { Icon, type IconName } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { Panel } from "./Panel";

const PERMISSIONS = [
  { permission: "change", name: "Look and change", note: "You can undo everything it does" },
  { permission: "look", name: "Look only" },
] as const satisfies readonly { permission: Permission; name: string; note?: string }[];

export const PERMISSION_ICONS: Record<Permission, IconName> = { change: "pencil", look: "eye" };

/** Milliseconds during which the button says that the sentence is copied. */
const COPIED_FOR = 2_000;

export function AssistantPanel({ startChat }: { startChat: () => void }) {
  const editor = useEditor();
  const chat = useEditorState((state) => state.chat.state);
  const isOpen = useEditorState((state) => state.panel === "assistant");
  const connection = useEditorState((state) => state.assistant);
  if (!isOpen) return null;
  const isWaiting = chat === "missing" || chat === "asking";
  if (chat === "starting" || isWaiting) {
    return (
      <Panel title="Assistant" onClose={() => editor.toggleAssistant()}>
        <p>The chat is {isWaiting ? "waiting for you" : "starting"}, on the right.</p>
      </Panel>
    );
  }
  return (
    <Panel title="Assistant" onClose={() => editor.toggleAssistant()}>
      {(connection.state === "off" || connection.state === "code") && <Ways startChat={startChat} {...(connection.state === "code" && { code: connection })} />}
      {connection.state === "asking" && <Asking {...connection} />}
      {connection.state === "on" && <On {...connection} />}
    </Panel>
  );
}

/** Where the user wants to talk: beside the plan, or in the app of their assistant. */
function Ways({ startChat, code }: { startChat: () => void; code?: Extract<Connection, { state: "code" }> }) {
  const editor = useEditor();
  const elsewhere = useRef<HTMLButtonElement>(null);
  const wasElsewhere = useRef(false);
  const isElsewhere = code !== undefined;
  // The button that had the keyboard is gone after Back. Code does the same for the way there.
  useEffect(() => {
    if (wasElsewhere.current && !isElsewhere) elsewhere.current?.focus();
    wasElsewhere.current = isElsewhere;
  }, [isElsewhere]);
  if (code) {
    return (
      <Code key={code.code} {...code}>
        <p>Paste it there, then come back here and click Connect.</p>
        <button type="button" className="tool plain wide" onClick={() => editor.chooseAgain()}>
          Back
        </button>
      </Code>
    );
  }
  return (
    <>
      <p>Ask for changes in your own words. Where do you want to talk?</p>
      <button type="button" className="choice way" onClick={startChat}>
        Here, next to my plan
        <small>Opens a chat in Archi. Nothing to copy.</small>
        <small>You need: Codex on this computer. Archi helps you the first time.</small>
      </button>
      <button type="button" className="choice way" ref={elsewhere} onClick={() => editor.connectApp()}>
        In my assistant’s app
        <small>Stay in ChatGPT or Claude. You paste one sentence there.</small>
        <small>You need: its app on this computer, with Archi’s tools.</small>
      </button>
    </>
  );
}

/** What comes with it stays above the help, which can be too long for a small window. */
function Code({ code, otherVersion, isBlocked = false, children }: Extract<Connection, { state: "code" }> & { children: ReactNode }) {
  const sentence = useRef<HTMLParagraphElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  useEffect(() => copyButton.current?.focus(), []);
  const [copy, setCopy] = useState("Copy");
  useEffect(() => {
    if (copy !== "Copied") return;
    const timer = setTimeout(() => setCopy("Copy"), COPIED_FOR);
    return () => clearTimeout(timer);
  }, [copy]);

  const copySentence = async () => {
    const text = sentence.current?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setCopy("Copied");
    } catch {
      // The browser doesn't allow it. The text is then selected, ready for the usual shortcut.
      if (sentence.current) getSelection()?.selectAllChildren(sentence.current);
      setCopy("Press Copy on your keyboard");
    }
  };
  return (
    <>
      {otherVersion !== undefined && (
        <p className="error" role="alert">
          {isOlder(otherVersion) ? "The tools in your assistant are older than Archi. Add them again from the file that comes with Archi." : "Archi is older than the tools in your assistant. Update Archi, and open the new one."}
        </p>
      )}
      {isBlocked && (
        <p className="error" role="alert">
          The browser doesn’t let Archi reach your assistant. Allow it in the settings of this page, left of its address.
        </p>
      )}
      <p>Say this to your assistant:</p>
      <p className="sentence" ref={sentence}>
        Connect to Archi with the code <b>{code}</b>
      </p>
      <button type="button" className="tool primary wide" ref={copyButton} onClick={() => void copySentence()}>
        {copy}
      </button>
      {children}
      <details>
        <summary>First time?</summary>
        <p>Add Archi’s tools once. Claude Desktop: open the file archi.mcpb. ChatGPT and others: follow the README.</p>
        <p>Nothing happens? Quit your assistant, open it again, and say this once more.</p>
      </details>
    </>
  );
}

function Asking({ name, permission }: Extract<Connection, { state: "asking" }>) {
  const editor = useEditor();
  const connect = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const { activeElement } = document;
    if (!(activeElement instanceof HTMLInputElement)) connect.current?.focus();
  }, []);
  return (
    <>
      <Who icon="plug">{name} wants to connect</Who>
      <Permissions chosen={permission} />
      <p>It will read the whole plan, and may send it to the AI service it uses.</p>
      <button type="button" className="tool primary wide" ref={connect} onClick={() => editor.assistant.approve()}>
        Connect
      </button>
      <button type="button" className="tool plain wide" onClick={() => editor.assistant.refuse()}>
        Refuse
      </button>
    </>
  );
}

function On({ name, permission }: Extract<Connection, { state: "on" }>) {
  const editor = useEditor();
  return (
    <>
      <Who icon={PERMISSION_ICONS[permission]}>{name} is connected</Who>
      <Permissions chosen={permission} />
      <p>Select a wall, a door, a window or a piece of furniture to talk about “this one”.</p>
      <button type="button" className="tool plain wide" onClick={() => editor.assistant.disconnect()}>
        Disconnect
      </button>
    </>
  );
}

/** Read out by screen readers when it changes. */
function Who({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <p className="who" role="status">
      <Icon name={icon} />
      <span>{children}</span>
    </p>
  );
}

function Permissions({ chosen }: { chosen: Permission }) {
  const editor = useEditor();
  return PERMISSIONS.map(({ permission, name, ...rest }) => (
    <button
      key={permission}
      type="button"
      className="choice permission"
      aria-pressed={chosen === permission}
      onClick={() => editor.assistant.setPermission(permission)}
    >
      {name}
      {"note" in rest && <small>{rest.note}</small>}
    </button>
  ));
}
