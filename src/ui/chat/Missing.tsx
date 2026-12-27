import { useState } from "react";
import type { Missing as What } from "../../editor/chat";
import { useEditor } from "../useEditor";

const WORDS: Record<What, { readonly title: string; readonly text: string }> = {
  helper: { title: "Archi Chat isn’t on this computer yet", text: "It is a small program that lets this page talk to Codex. You install it once, with one command." },
  agent: { title: "Codex isn’t on this computer yet", text: "Codex is the assistant that answers here. It comes with the ChatGPT app." },
  "agent-old": { title: "Codex is too old for this chat", text: "Update the ChatGPT app, then come back here." },
  "sign-in": { title: "Sign in with ChatGPT", text: "The chat uses your own ChatGPT plan. You sign in on OpenAI’s page, and Archi never sees your password." },
  "other-version": { title: "Archi and Archi Chat don’t match", text: "They come from different versions. Install Archi Chat again, from the same version as this page." },
  blocked: { title: "The browser keeps Archi from this computer", text: "Allow it in the settings of this page, left of its address." },
};

/** The one thing to do next. The buttons that lead to a guide or a download come with the installation. */
export function Missing({ what }: { what: What }) {
  const { chat } = useEditor();
  const [isSigningIn, setSigningIn] = useState(false);
  const { title, text } = WORDS[what];
  return (
    <div className="ask" role="alert">
      <p>
        <b>{title}</b>
      </p>
      <p>{text}</p>
      {what === "sign-in" ? (
        <button
          type="button"
          className="tool primary wide"
          disabled={isSigningIn}
          onClick={() => {
            setSigningIn(true);
            chat.signIn();
          }}
        >
          {isSigningIn ? "Waiting for OpenAI’s page…" : "Sign in"}
        </button>
      ) : (
        <button type="button" className="tool primary wide" onClick={() => chat.tryAgain()}>
          Try again
        </button>
      )}
    </div>
  );
}
