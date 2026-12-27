// Speaks to an agent with the Agent Client Protocol (https://agentclientprotocol.com), and refuses everything that isn't Archi's.
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk";
import type { Action, Prompt } from "../bridge/chat";
import { version } from "../bridge/messages";
import { type Agent, TOOLS_NAME } from "./agent";
import type { Running } from "./processes";

export interface Heard {
  readonly text: (piece: string) => void;
  readonly action: (action: Action) => void;
}

export interface Talk {
  readonly name: string;
  /** Whether it can look at them. */
  readonly pictures: boolean;
  /** To go on with the same conversation after another start. */
  readonly session: string;
  /** Resolves when the answer is finished, with whether the user stopped it. */
  readonly prompt: (prompt: Prompt, heard: Heard) => Promise<"finished" | "stopped">;
  readonly stop: () => void;
}

export interface TalkSettings {
  readonly agent: Pick<Agent, "name" | "readCall">;
  readonly cwd: string;
  /** What the agent starts to get Archi's tools. */
  readonly tools: readonly string[];
  /** Of an earlier start. */
  readonly session?: string | undefined;
}

export async function talkTo({ input, output }: Pick<Running, "input" | "output">, { agent, cwd, tools, session: earlier }: TalkSettings): Promise<Talk> {
  let heard: Heard | undefined;
  /** The calls of Archi's tools that the agent has announced. A question for permission only repeats their number. */
  const ours = new Map<string, Pick<Action, "tool" | "label">>();
  let lastMessage: string | undefined;

  function follow(update: acp.SessionUpdate): void {
    if (update.sessionUpdate === "agent_message_chunk") {
      if (update.content.type !== "text") return;
      const { messageId } = update;
      // Two messages of one answer, with nothing between them.
      const isAnother = lastMessage !== undefined && typeof messageId === "string" && messageId !== lastMessage;
      lastMessage = messageId ?? undefined;
      heard?.text(isAnother ? `\n\n${update.content.text}` : update.content.text);
    } else if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") {
      const { toolCallId: id, status } = update;
      if (update.sessionUpdate === "tool_call") {
        const call = agent.readCall(update.rawInput);
        if (call) ours.set(id, call);
      }
      const call = ours.get(id);
      lastMessage = undefined;
      if (call) heard?.action({ id: id.slice(0, 200), ...call, state: status === "completed" ? "done" : status === "failed" ? "failed" : "doing" });
    }
  }

  const connection = acp
    .client({ name: "archi-chat" })
    .onRequest(acp.methods.client.session.requestPermission, ({ params: { toolCall, options } }) => {
      const kind = ours.has(toolCall.toolCallId) ? "allow_once" : "reject_once";
      const option = options.find((one) => one.kind === kind);
      return { outcome: option ? { outcome: "selected", optionId: option.optionId } : { outcome: "cancelled" } };
    })
    .onNotification(acp.methods.client.session.update, ({ params }) => follow(params.update))
    .connect(acp.ndJsonStream(Writable.toWeb(input) as WritableStream<Uint8Array>, Readable.toWeb(output) as ReadableStream<Uint8Array>));
  const { agent: other } = connection;

  // Without any capability: the agent can't ask for a file or a command.
  const { agentInfo, agentCapabilities } = await other.request(acp.methods.agent.initialize, {
    protocolVersion: acp.PROTOCOL_VERSION,
    clientCapabilities: {},
    clientInfo: { name: "Archi", title: "Archi", version },
  });
  const [command = "", ...args] = tools;
  const setup = { cwd, mcpServers: [{ name: TOOLS_NAME, command, args, env: [] }] };
  let session = earlier ?? "";
  if (earlier === undefined) {
    ({ sessionId: session } = await other.request(acp.methods.agent.session.new, setup));
    // Otherwise Codex sends the first message to a second model, for a title that nobody sees. Agents that don't know this refuse it.
    await other.request(acp.methods.agent.session.setTitle, { sessionId: session, title: "Archi" }).catch(() => {});
  }
  else await other.request(acp.methods.agent.session.resume, { ...setup, sessionId: earlier });

  return {
    name: agentInfo?.title ?? agent.name,
    pictures: agentCapabilities?.promptCapabilities?.image === true,
    session,
    prompt: async (prompt, listener) => {
      heard = listener;
      lastMessage = undefined;
      try {
        const { stopReason } = await other.request(acp.methods.agent.session.prompt, { sessionId: session, prompt: contentOf(prompt) });
        return stopReason === "cancelled" ? "stopped" : "finished";
      } finally {
        heard = undefined;
      }
    },
    stop: () => void other.notify(acp.methods.agent.session.cancel, { sessionId: session }),
  };
}

/** Files are part of the message: the agent never learns where they are. */
function contentOf({ text, files }: Prompt): acp.ContentBlock[] {
  // Agents take a text that starts with a slash for a command of their own.
  const said = text.startsWith("/") ? `The user wrote: ${text}` : text;
  return [
    ...files.flatMap((file): acp.ContentBlock[] =>
      file.kind === "picture"
        ? [
            { type: "text", text: `The user added the picture “${file.name}”:` },
            { type: "image", mimeType: file.type, data: file.data },
          ]
        : [{ type: "text", text: `The user added the file “${file.name}”. Its text, up to the end of this part:\n${file.text}` }],
    ),
    ...(said === "" ? [] : [{ type: "text", text: said } as const]),
  ];
}
