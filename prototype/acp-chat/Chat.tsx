// The chat: what the user types goes to their own agent, which changes the plan through Archi's tools.
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { Permission } from "../../src/bridge/messages";
import { useEditor, useEditorState } from "../../src/ui/useEditor";
import type { FromHelper, FromPage } from "./messages";
import "./chat.css";

type Item =
  | { readonly who: "user" | "agent" | "note"; readonly text: string }
  | { readonly who: "tool"; readonly id: string; readonly title: string; readonly status: string };

type State = "off" | "starting" | "idle" | "working";

export function Chat() {
  const editor = useEditor();
  const connection = useEditorState((state) => state.assistant);
  const socket = useRef<WebSocket>(undefined);
  const end = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>("off");
  const [items, setItems] = useState<readonly Item[]>([]);
  const [text, setText] = useState("");
  const [name, setName] = useState("Codex");

  useEffect(() => {
    // Without a result: some browsers give a promise, which React would take for a clean-up.
    end.current?.scrollIntoView({ block: "end" });
  }, [items, connection.state]);
  // Disconnected or refused in Archi: the agent has nothing left to do.
  const wasThere = useRef(false);
  useEffect(() => {
    if (connection.state === "off" && wasThere.current) socket.current?.close();
    wasThere.current = connection.state !== "off";
  }, [connection.state]);

  const add = (item: Item) => setItems((all) => [...all, item]);
  const say = (message: FromPage) => socket.current?.send(JSON.stringify(message));

  function hear(message: FromHelper): void {
    switch (message.type) {
      case "ready":
        setName(message.name);
        return setState("idle");
      case "text":
        return setItems((all) => {
          const last = all.at(-1);
          return last?.who === "agent" ? [...all.slice(0, -1), { ...last, text: last.text + message.text }] : [...all, { who: "agent", text: message.text }];
        });
      case "tool":
        return setItems((all) => {
          const { id, title, status } = message;
          if (!all.some((item) => item.who === "tool" && item.id === id)) return [...all, { who: "tool", id, title: title ?? "Tool", status: status ?? "pending" }];
          return all.map((item) => (item.who === "tool" && item.id === id ? { ...item, title: title ?? item.title, status: status ?? item.status } : item));
        });
      case "denied":
        return add({ who: "note", text: `Refused: ${message.title}` });
      case "done":
        if (message.reason !== "end_turn") add({ who: "note", text: message.reason === "cancelled" ? "Stopped" : `Ended: ${message.reason}` });
        return setState("idle");
      case "failed":
        add({ who: "note", text: message.message });
        return setState((was) => (was === "working" ? "idle" : was));
    }
  }

  function start(): void {
    // An external assistant that is connected, or a code that is shown, gives way.
    editor.assistant.disconnect();
    editor.assistant.closePanel();
    editor.assistant.open();
    const { connection: opened } = editor.assistant;
    if (opened.state !== "code") return;
    setState("starting");
    const opening = new WebSocket(`ws://${location.host}/`);
    socket.current = opening;
    opening.addEventListener("open", () => say({ type: "start", key: location.hash.slice(1), code: opened.code }));
    opening.addEventListener("message", ({ data }: MessageEvent<string>) => hear(JSON.parse(data) as FromHelper));
    opening.addEventListener("close", () => {
      setState("off");
      editor.assistant.disconnect();
      editor.assistant.closePanel();
      add({ who: "note", text: "Disconnected" });
    });
  }

  function send(event: FormEvent): void {
    event.preventDefault();
    if (state !== "idle" || !text.trim()) return;
    add({ who: "user", text: text.trim() });
    say({ type: "prompt", text });
    setText("");
    setState("working");
  }

  function allow(permission: Permission): void {
    editor.assistant.setPermission(permission);
    editor.assistant.approve();
  }

  return (
    <aside className="card chat" aria-label="Chat" onKeyDown={(event) => event.stopPropagation()}>
      <h2>Chat{state !== "off" && ` with ${name}`}</h2>
      <div className="said" role="log">
        {items.map((item, index) =>
          item.who === "tool" ? (
            <p key={item.id} className={`tool-use ${item.status}`}>
              {nameOf(item.title)}
            </p>
          ) : (
            // Items are only added at the end.
            // eslint-disable-next-line react/no-array-index-key
            <p key={index} className={item.who}>
              {item.text}
            </p>
          ),
        )}
        {connection.state === "asking" && state !== "off" && (
          <div className="ask" role="alert">
            <p>{name} may read this plan, and sends it to its AI service. What else may it do?</p>
            <button type="button" className="tool primary wide" onClick={() => allow("change")}>
              Look and change
            </button>
            <button type="button" className="tool plain wide" onClick={() => allow("look")}>
              Look only
            </button>
            <button type="button" className="tool plain wide" onClick={() => editor.assistant.refuse()}>
              Refuse
            </button>
          </div>
        )}
        {state === "working" && connection.state !== "asking" && <p className="note">Working…</p>}
        <div ref={end} />
      </div>
      {state === "off" ? (
        <button type="button" className="tool primary wide" onClick={start}>
          Start with my Codex
        </button>
      ) : (
        <form onSubmit={send}>
          <input type="text" aria-label="Message" placeholder={state === "starting" ? "Starting…" : "Ask for a change"} value={text} onChange={(event) => setText(event.target.value)} />
          {state === "working" ? (
            <button type="button" className="tool" onClick={() => say({ type: "stop" })}>
              Stop
            </button>
          ) : (
            <button type="submit" className="tool primary" disabled={state !== "idle" || !text.trim()}>
              Send
            </button>
          )}
        </form>
      )}
    </aside>
  );
}

/** `archi-chat: change-plan` as "change plan". */
const nameOf = (title: string) => (title.split(/: |__/).at(-1) ?? title).replace(/[_-]/g, " ");
