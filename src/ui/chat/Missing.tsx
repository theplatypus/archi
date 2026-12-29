import { useState } from "react";
import readme from "../../../README.md?raw";
import type { Missing as What } from "../../editor/chat";
import { useEditor } from "../useEditor";

type Way = "guide" | "download";

const WORDS: Record<What, { readonly title: string; readonly text: string; readonly way?: readonly [Way, string] }> = {
  helper: {
    title: "Archi Chat isn’t on this computer yet",
    text: "It is a small program that lets this page talk to Codex. You install it once, with one command.",
    way: ["guide", "How to install it"],
  },
  agent: { title: "Codex isn’t on this computer yet", text: "Codex is the assistant that answers here. It comes with the ChatGPT app.", way: ["download", "Get the ChatGPT app"] },
  "agent-old": { title: "Codex is too old for this chat", text: "Update the ChatGPT app, then come back here.", way: ["download", "Update the ChatGPT app"] },
  "sign-in": { title: "Sign in with ChatGPT", text: "The chat uses your own ChatGPT plan. You sign in on OpenAI’s page, and Archi never sees your password." },
  "other-version": {
    title: "Archi and Archi Chat don’t match",
    text: "They come from different versions. Install Archi Chat again, from the same version as this page.",
    way: ["guide", "How to install it"],
  },
  blocked: { title: "The browser keeps Archi from this computer", text: "Allow it in the settings of this page, left of its address." },
};

const DOWNLOAD = "https://chatgpt.com/download";

/** What the README says about the chat. It is in the page, so that it is there without the internet and wherever the page was put. */
export const GUIDE = /^## Talk to Codex.*?(?=^## )/ms.exec(readme)?.[0].trim() ?? "";

function follow(way: Way): void {
  if (way === "download") {
    window.open(DOWNLOAD, "_blank", "noopener,noreferrer");
    return;
  }
  const address = URL.createObjectURL(new Blob([GUIDE], { type: "text/plain;charset=utf-8" }));
  window.open(address, "_blank", "noopener");
  // The new tab has read it by then.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

/** What it is, and the next thing to do. */
export function Missing({ what }: { what: What }) {
  const { chat } = useEditor();
  const [isSigningIn, setSigningIn] = useState(false);
  const { title, text, way } = WORDS[what];
  return (
    <div className="ask" role="alert">
      <p>
        <b>{title}</b>
      </p>
      <p>{text}</p>
      {what === "sign-in" ? (
        <>
          {/* OpenAI asks for this before anything is processed. The whole notice is PRIVACY.md. */}
          <p>
            What you write, the files you add and your whole plan will go to OpenAI, once you have agreed. Your sign-in stays on this computer,
            and whoever makes Archi gets nothing.
          </p>
          <button
            type="button"
            className="tool primary wide"
            disabled={isSigningIn}
            onClick={() => {
              setSigningIn(true);
              chat.signIn();
            }}
          >
            {isSigningIn ? "Waiting for OpenAI’s page…" : "Continue with ChatGPT"}
          </button>
          <small>Archi isn’t made or endorsed by OpenAI</small>
        </>
      ) : (
        <>
          {way && (
            <button type="button" className="tool plain wide" onClick={() => follow(way[0])}>
              {way[1]}
            </button>
          )}
          <button type="button" className="tool primary wide" onClick={() => chat.tryAgain()}>
            Try again
          </button>
        </>
      )}
    </div>
  );
}
