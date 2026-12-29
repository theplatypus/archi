import { useLayoutEffect, useRef } from "react";
import type { Item } from "../../editor/chat";
import { useEditor, useEditorState } from "../useEditor";
import { Approval, Pairing } from "./Approval";
import { SentFiles } from "./Files";
import { Missing } from "./Missing";
import { LIMIT, LimitReached, UseTold } from "./Use";

/** Pixels from the end within which the user is taken to follow. */
const NEAR = 40;

export function Log() {
  const editor = useEditor();
  const { state, items, waiting, agent = "Codex", sign, missing, tellsUse } = useEditorState((all) => all.chat);
  const log = useRef<HTMLDivElement>(null);
  const isAtEnd = useRef(true);
  // After every change, unless the user has gone back to read.
  useLayoutEffect(() => {
    if (log.current && isAtEnd.current) log.current.scrollTop = log.current.scrollHeight;
  });
  const isWorking = state === "working";
  return (
    <div
      className="log"
      ref={log}
      onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
        isAtEnd.current = scrollHeight - scrollTop - clientHeight < NEAR;
      }}
    >
      {items.map((item, index) => (
        // Nothing is ever put in between.
        // oxlint-disable-next-line react/no-array-index-key
        <Shown key={index} item={item} isUnfinished={isWorking && index === items.length - 1} />
      ))}
      {state === "starting" && sign === undefined && <p className="note">Starting {agent}…</p>}
      {sign !== undefined && <Pairing sign={sign} />}
      {state === "missing" && missing && <Missing what={missing} />}
      {state === "asking" && (tellsUse ? <UseTold /> : <Approval agent={agent} />)}
      {waiting.length > 0 && state !== "working" && state !== "missing" && <p className="note">Sent as soon as {agent} is ready</p>}
      {isWorking && <p className="note">Working…</p>}
      {state === "ended" && (
        <button type="button" className="tool plain wide" onClick={() => editor.chat.open()}>
          Start a new chat
        </button>
      )}
      <Spoken items={items} isWorking={isWorking} />
    </div>
  );
}

/** Text of the agent is shown as it is: never as a link, a picture or anything else that it could make of it. */
function Shown({ item, isUnfinished }: { item: Item; isUnfinished: boolean }) {
  switch (item.kind) {
    case "user":
      return (
        <>
          {item.files.length > 0 && <SentFiles files={item.files} />}
          {item.text !== "" && <p className="mine">{item.text}</p>}
        </>
      );
    case "agent":
      return <p aria-busy={isUnfinished}>{item.text}</p>;
    case "action":
      return <p className={`did ${item.state}`}>{item.words}</p>;
    case "note":
      return <p className="note">{item.text}</p>;
    case "limit":
      return <LimitReached text={item.text} />;
  }
}

/** Tells a screen reader what is new. An answer only once it is finished, not piece by piece. */
function Spoken({ items, isWorking }: { items: readonly Item[]; isWorking: boolean }) {
  const last = items.findLast((item, index) => item.kind !== "user" && !(item.kind === "agent" && isWorking && index === items.length - 1));
  return (
    <p className="spoken" role="status">
      {last && wordsOf(last)}
    </p>
  );
}

function wordsOf(item: Item): string {
  switch (item.kind) {
    case "user":
      return "";
    case "action":
      return `${item.words}: ${{ doing: "under way", done: "done", failed: "not done" }[item.state]}`;
    case "limit":
      return `${LIMIT}. ${item.text}`;
    default:
      return item.text;
  }
}
