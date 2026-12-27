import { useEffect, useRef } from "react";
import { useEditor, useEditorState } from "../useEditor";

export function Writing() {
  const { chat } = useEditor();
  const state = useEditorState((all) => all.chat.state);
  const { text, problem } = useEditorState((all) => all.chat.draft);
  const field = useRef<HTMLInputElement>(null);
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
      {problem !== undefined && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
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
