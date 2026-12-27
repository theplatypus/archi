// The chat: what the user types goes to their own agent, which changes the plan through Archi's tools.
import { type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import type { Permission } from "../../src/bridge/messages";
import { Icon } from "../../src/ui/Icon";
import { useEditor, useEditorState } from "../../src/ui/useEditor";
import type { FromHelper, FromPage } from "./messages";
import "./chat.css";

type Item =
  | { readonly who: "user" | "agent" | "note"; readonly text: string }
  | { readonly who: "tool"; readonly id: string; readonly title: string; readonly status: string };

type State = "off" | "starting" | "idle" | "working";

/** Pixels. The panel also leaves enough for Archi's bars, see chat.css. */
const WIDTH = { min: 280, usual: 360, max: 900, step: 20 };

export type Conversation = ReturnType<typeof useConversation>;

/** Lives as long as the page, because the Assistant panel starts it before the chat is there. */
export function useConversation() {
  const editor = useEditor();
  const connection = useEditorState((state) => state.assistant);
  const socket = useRef<WebSocket>(undefined);
  const [state, setState] = useState<State>("off");
  const [items, setItems] = useState<readonly Item[]>([]);
  const [isOpen, setOpen] = useState(false);
  const [name, setName] = useState("Codex");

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
    // An external assistant that is connected, a code that is shown or an earlier chat gives way.
    socket.current?.close();
    if (editor.getState().panel === "assistant") editor.toggleAssistant();
    editor.assistant.disconnect();
    editor.assistant.closePanel();
    editor.assistant.open();
    const { connection: opened } = editor.assistant;
    if (opened.state !== "code") return;
    setOpen(true);
    // The agent remembers nothing of an earlier chat.
    setItems([]);
    setState("starting");
    const opening = new WebSocket(`ws://${location.host}/`);
    socket.current = opening;
    const ifCurrent =
      <Given extends unknown[]>(then: (...given: Given) => void) =>
      (...given: Given) => {
        if (socket.current === opening) then(...given);
      };
    opening.addEventListener("open", () => opening.send(JSON.stringify({ type: "start", key: location.hash.slice(1), code: opened.code } satisfies FromPage)));
    opening.addEventListener(
      "message",
      ifCurrent(({ data }: MessageEvent<string>) => hear(JSON.parse(data) as FromHelper)),
    );
    opening.addEventListener(
      "close",
      ifCurrent(() => {
        socket.current = undefined;
        setState("off");
        editor.assistant.disconnect();
        editor.assistant.closePanel();
        add({ who: "note", text: "Disconnected" });
      }),
    );
  }

  function send(text: string): void {
    add({ who: "user", text });
    say({ type: "prompt", text });
    setState("working");
  }

  function allow(permission: Permission): void {
    editor.assistant.setPermission(permission);
    editor.assistant.approve();
  }

  /** Also ends the connection: an agent that nobody sees shouldn't work on the plan. */
  function close(): void {
    socket.current?.close();
    setOpen(false);
  }

  return { isOpen, state, items, name, isAsking: connection.state === "asking" && state !== "off", start, send, allow, close, refuse: () => editor.assistant.refuse(), stop: () => say({ type: "stop" }) };
}

export function Chat({ chat }: { chat: Conversation }) {
  const { state, items, name, isAsking } = chat;
  const [text, setText] = useState("");
  const [width, setWidth] = useState(WIDTH.usual);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Without a result: some browsers give a promise, which React would take for a clean-up.
    end.current?.scrollIntoView({ block: "end" });
  }, [items, isAsking]);

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (state !== "idle" || !text.trim()) return;
    chat.send(text.trim());
    setText("");
  }

  function allow(permission: Permission): void {
    chat.allow(permission);
    input.current?.focus();
  }

  return (
    <aside className="chat" aria-label="Chat" style={{ "--width": `${width}px` } as CSSProperties} onKeyDown={(event) => event.stopPropagation()}>
      <Edge width={width} onChange={setWidth} />
      <header>
        <h2>Chat{state !== "off" && ` with ${name}`}</h2>
        <button type="button" className="tool" aria-label="Close the chat" title="Close the chat and disconnect" onClick={chat.close}>
          <Icon name="close" />
        </button>
      </header>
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
        {isAsking && (
          <div className="ask" role="alert">
            <p>{name} will read this plan and send it to its AI service. What else may it do?</p>
            <button type="button" className="tool primary wide" onClick={() => allow("change")}>
              Look and change
            </button>
            <button type="button" className="tool plain wide" onClick={() => allow("look")}>
              Look only
            </button>
            <button type="button" className="tool plain wide" onClick={chat.refuse}>
              Refuse
            </button>
          </div>
        )}
        {state === "starting" && !isAsking && <p className="note">Starting {name}…</p>}
        {state === "working" && !isAsking && <p className="note">Working…</p>}
        <div ref={end} />
      </div>
      {state === "off" ? (
        <button type="button" className="tool primary wide" onClick={chat.start}>
          Start again
        </button>
      ) : (
        <form onSubmit={submit}>
          <input ref={input} type="text" aria-label="Message" placeholder="Ask for a change" value={text} onChange={(event) => setText(event.target.value)} />
          {state === "working" ? (
            <button type="button" className="tool" onClick={chat.stop}>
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

/** The left edge of the panel. Dragging it or pressing the arrow keys changes the width, and a double click resets it. */
function Edge({ width, onChange }: { width: number; onChange: (width: number) => void }) {
  /** The width that is shown can be smaller than the wanted one, in a small window. */
  const shown = (edge: HTMLElement) => edge.parentElement?.offsetWidth ?? width;
  const change = (to: number) => onChange(Math.min(WIDTH.max, Math.max(WIDTH.min, to)));
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) change(window.innerWidth - event.clientX);
  };
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: WIDTH.step, ArrowRight: -WIDTH.step }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    change(shown(event.currentTarget) + by);
  };
  return (
    <div
      className="edge"
      role="separator"
      tabIndex={0}
      aria-label="Width of the chat"
      aria-orientation="vertical"
      aria-valuenow={width}
      aria-valuemin={WIDTH.min}
      aria-valuemax={WIDTH.max}
      onPointerDown={(event) => event.button === 0 && event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={drag}
      onDoubleClick={() => onChange(WIDTH.usual)}
      onKeyDown={press}
    />
  );
}

/** `archi-chat: change-plan` as "change plan". */
const nameOf = (title: string) => (title.split(/: |__/).at(-1) ?? title).replace(/[_-]/g, " ");
