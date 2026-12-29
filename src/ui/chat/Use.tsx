// That the chat uses the user's ChatGPT plan. OpenAI asks for each of these: https://developers.openai.com/siwc/ui-ux-guidelines.
// Its logo isn't here, because nobody has allowed Archi to pass it on.
import { useEditor } from "../useEditor";

const USAGE = "https://chatgpt.com/settings/usage";

export const LIMIT = "The limit of your ChatGPT plan is reached";

function ManageUsage({ className }: { className: string }) {
  return (
    <button type="button" className={className} title="Opens the settings of ChatGPT" onClick={() => window.open(USAGE, "_blank", "noopener,noreferrer")}>
      Manage usage
    </button>
  );
}

/** Once, after the first sign-in. */
export function UseTold() {
  const { chat } = useEditor();
  return (
    <div className="ask" role="alert">
      <p>
        <b>You’re using your ChatGPT plan</b>
      </p>
      <p>What you ask here counts towards its limits. You can see and manage that in the settings of ChatGPT.</p>
      <button type="button" className="tool primary wide" onClick={() => chat.understand()}>
        Got it
      </button>
      <small>Only the first time</small>
    </div>
  );
}

/** Below the field, while the chat can be used. */
export function UseLine() {
  return (
    <div className="use">
      Using ChatGPT plan
      <ManageUsage className="link" />
    </div>
  );
}

/** Not an alert: the log already tells a screen reader what is new. */
export function LimitReached({ text }: { text: string }) {
  return (
    <div className="ask">
      <p>
        <b>{LIMIT}</b>
      </p>
      <p>{text}</p>
      <ManageUsage className="tool primary wide" />
    </div>
  );
}
