import type { Permission } from "../../bridge/messages";
import { useEditor } from "../useEditor";

/** The window of the helper shows the same sign, so that the user knows that this page has asked. */
export function Pairing({ sign }: { sign: string }) {
  return (
    <div className="ask" role="alert">
      <p>
        <b>Is this you?</b>
      </p>
      <p>Archi Chat has opened a window and asks if this page may use it. Agree there if it shows this too:</p>
      <p className="sign">{sign}</p>
      <small>Only the first time</small>
    </div>
  );
}

export function Approval({ agent }: { agent: string }) {
  const { assistant } = useEditor();
  const approve = (permission: Permission) => {
    assistant.setPermission(permission);
    assistant.approve();
  };
  return (
    <div className="ask" role="alert">
      <p>{agent} will send the whole plan, and the files you add, to its AI service. What may it do?</p>
      <button type="button" className="tool primary wide" onClick={() => approve("change")}>
        Look and change
      </button>
      <small>You can undo everything it does</small>
      <button type="button" className="tool plain wide" onClick={() => approve("look")}>
        Look only
      </button>
      <button type="button" className="tool plain wide" onClick={() => assistant.refuse()}>
        Refuse
      </button>
    </div>
  );
}
