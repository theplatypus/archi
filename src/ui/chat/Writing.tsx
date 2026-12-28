import { useEffect, useRef } from "react";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { DraftFiles } from "./Files";

export function Writing() {
  const { chat } = useEditor();
  const state = useEditorState((all) => all.chat.state);
  const { text, problem } = useEditorState((all) => all.chat.draft);
  const field = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const write = () => field.current?.focus();
  const isAsked = state === "asking";
  // When the chat opens, and again once the user has answered.
  useEffect(() => {
    if (!isAsked) field.current?.focus();
  }, [isAsked]);
  const isWorking = state === "working";
  return (
    <form
      className="writing"
      onSubmit={(event) => {
        event.preventDefault();
        chat.send();
      }}
    >
      <DraftFiles onRemoved={write} />
      {problem !== undefined && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <button
        type="button"
        className="tool add"
        aria-label="Add pictures or text files"
        title="Add pictures or text files. You can also drop or paste them here"
        onClick={() => picker.current?.click()}
      >
        <Icon name="clip" />
      </button>
      <input
        ref={picker}
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,.txt,.csv,.md,.markdown"
        onChange={({ target }) => {
          void chat.addFiles([...(target.files ?? [])]);
          // So that the same file can be chosen again.
          target.value = "";
          write();
        }}
      />
      <input ref={field} type="text" aria-label="Message" placeholder="Ask for a change" autoComplete="off" value={text} onChange={({ target }) => chat.write(target.value)} />
      {isWorking ? (
        <button key="stop" type="button" className="tool plain" onClick={() => chat.stop()}>
          Stop
        </button>
      ) : (
        <button key="send" type="submit" className="tool primary">
          Send
        </button>
      )}
    </form>
  );
}
