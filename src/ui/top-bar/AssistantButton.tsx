import { Toolbar } from "radix-ui";
import type { Connection } from "../../editor/assistant";
import { Icon } from "../Icon";
import { PERMISSION_ICONS } from "../panel/AssistantPanel";
import { useEditor, useEditorState } from "../useEditor";

/** Always the same width, so that nothing moves when an assistant comes or goes. */
export function AssistantButton() {
  const editor = useEditor();
  const connection = useEditorState((state) => state.assistant);
  const isOpen = useEditorState((state) => state.panel === "assistant");
  const { state } = connection;
  const isLost = (state === "asking" || state === "on") && connection.isInterrupted === true;
  const title = titleOf(connection);
  return (
    <Toolbar.Button
      className="tool assistant"
      data-state={isLost ? "lost" : state}
      aria-label={title}
      aria-expanded={isOpen}
      title={title}
      onClick={() => editor.toggleAssistant()}
    >
      <Icon name={isLost ? "unplug" : state === "on" ? PERMISSION_ICONS[connection.permission] : "plug"} />
      <span>{state === "on" ? connection.name : "Assistant"}</span>
    </Toolbar.Button>
  );
}

function titleOf(connection: Connection): string {
  if ((connection.state === "asking" || connection.state === "on") && connection.isInterrupted) return `Connection to ${connection.name} lost. Archi is trying again`;
  if (connection.state === "asking") return `${connection.name} wants to connect`;
  if (connection.state !== "on") return "Connect an AI assistant to this plan";
  return `${connection.name} is connected and ${connection.permission === "change" ? "can look and change" : "can only look"}`;
}
