// The parts of the Assistant panel that only the page for the web has: two steps, what can go wrong, and where the plan goes.
// See specs/006-online-version/contracts/editor.md.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Connection } from "../../editor/assistant";
import type { Trouble } from "../../editor/link";
import { Away } from "../About";
import { useEditor } from "../useEditor";
import { Who, useCopy } from "./AssistantPanel";
import { ASSISTANTS, isKnown, relayAddress } from "./assistants";

export const PRIVACY = "/privacy";

/** Before an assistant is there. */
export function Steps({ connection }: { connection: Extract<Connection, { state: "off" | "code" | "trouble" }> }) {
  const [whom, setWhom] = useState<string>();
  const { state } = connection;
  // An assistant could be faster than the way to the relay.
  const code = connection.state === "code" && !connection.isOpening ? connection.code : undefined;
  return (
    <>
      {state === "trouble" ? (
        <WentWrong key={connection.trouble} trouble={connection.trouble} />
      ) : (
        <>
          <Add key={code} isOpen={code === undefined && !isKnown()} whom={whom} onChoose={setWhom} />
          <section className="step">
            <h3>2. Connect this plan</h3>
            {code === undefined ? <Show isOpening={state === "code"} /> : <Sentence key={code} code={code} />}
          </section>
        </>
      )}
      <div className="foot">
        <p>
          <Away to={PRIVACY}>What happens to my plan?</Away>
        </p>
        <p>
          <Away to={`${PRIVACY}#without-a-server`}>Rather without a server?</Away>
        </p>
      </div>
    </>
  );
}

function Add({ isOpen, whom, onChoose }: { isOpen: boolean; whom: string | undefined; onChoose: (whom: string | undefined) => void }) {
  const address = useRef<HTMLParagraphElement>(null);
  const [label, copy] = useCopy(address, "Copy the address");
  const chosen = ASSISTANTS.find(({ name }) => name === whom);
  // React would close it again with every change around it, if it were told to.
  const [wasOpen] = useState(isOpen);
  return (
    <details className="step" open={wasOpen}>
      <summary>1. Add Archi, only once</summary>
      <div className="whom" role="group" aria-label="Your assistant">
        {ASSISTANTS.map(({ name }) => (
          <button key={name} type="button" className="choice" aria-pressed={name === whom} onClick={() => onChoose(name === whom ? undefined : name)}>
            {name}
          </button>
        ))}
      </div>
      {chosen && (
        <>
          <p>{chosen.needs}</p>
          <p>{chosen.where}</p>
          <p className="sentence address" ref={address}>
            {relayAddress()}
          </p>
          <button type="button" className="tool plain wide" onClick={copy}>
            {label}
          </button>
        </>
      )}
    </details>
  );
}

function Show({ isOpening }: { isOpening: boolean }) {
  const editor = useEditor();
  return (
    <>
      <p>You get a sentence to paste there.</p>
      <button type="button" className="tool primary wide" aria-busy={isOpening} onClick={() => editor.connectApp()}>
        {isOpening ? "One moment…" : "Show the code"}
      </button>
    </>
  );
}

function Sentence({ code }: { code: string }) {
  const sentence = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  const [label, copy] = useCopy(sentence);
  return (
    <>
      <p>Say this to your assistant:</p>
      <p className="sentence" ref={sentence}>
        Connect to Archi with the code <b>{code}</b>
      </p>
      <button type="button" className="tool primary wide" ref={button} onClick={copy}>
        {label}
      </button>
      <p>Then come back here and click Connect. The code works once, for 10 minutes.</p>
    </>
  );
}

const TROUBLES: Record<Trouble, { readonly title: string; readonly text: () => string; readonly button?: string }> = {
  ended: { title: "The connection has ended", text: () => "Archi couldn’t reach its server for 2 minutes. Your plan is still here. Connect again with a new code.", button: "Show a new code" },
  expired: { title: "The code has ended", text: () => "Nobody used it for 10 minutes.", button: "Show a new code" },
  unreachable: { title: "Assistants can’t connect right now", text: () => "Archi’s server doesn’t answer. You can go on drawing and saving.", button: "Try again" },
  "too-many": { title: "Too many tries", text: () => "Wait a minute before you try again. You can go on drawing and saving.", button: "Try again" },
  full: { title: "Assistants are used up for today", text: () => `They work again after midnight UTC, which is ${midnight()} for you. You can go on drawing and saving.` },
  "old-page": { title: "There is a newer Archi", text: () => "This page is too old for assistants. Save your plan, then load the page again. Nothing changes until you do.", button: "Save…" },
};

/** The start of the next day of the host, on the clock of the user. */
function midnight(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return next.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });
}

function WentWrong({ trouble }: { trouble: Trouble }) {
  const editor = useEditor();
  const { title, text, button } = TROUBLES[trouble];
  const action = useRef<HTMLButtonElement>(null);
  // What had the keyboard is gone. Someone who draws meanwhile isn't disturbed.
  useEffect(() => {
    if (document.activeElement === document.body) action.current?.focus();
  }, []);
  return (
    <>
      <p className="trouble" role="status">
        <b>{title}</b>
        {text()}
      </p>
      {button !== undefined && (
        <button type="button" className="tool primary wide" ref={action} onClick={() => void (trouble === "old-page" ? editor.save() : editor.connectApp())}>
          {button}
        </button>
      )}
    </>
  );
}

/** In the approval. The name is only what the assistant says. */
export function WhereItGoes() {
  return (
    <>
      <p>
        Your whole plan then goes through Archi’s server, which keeps nothing of it, to this assistant and the company behind it. <Away to={PRIVACY}>More</Away>
      </p>
      <p>Only connect if you have just given it the code.</p>
    </>
  );
}

/** While the page tries to come back. */
export function Lost({ connection: { state, name } }: { connection: Extract<Connection, { state: "asking" | "on" }> }): ReactNode {
  const editor = useEditor();
  return (
    <>
      <Who icon="unplug">Connection lost. Archi is trying again</Who>
      <p className="lost">You can go on drawing. {name} can’t see or change your plan until it is back.</p>
      <button type="button" className="tool plain wide" onClick={() => (state === "on" ? editor.assistant.disconnect() : editor.assistant.refuse())}>
        {state === "on" ? "Disconnect" : "Refuse"}
      </button>
    </>
  );
}
