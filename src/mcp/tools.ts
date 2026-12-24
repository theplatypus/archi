// What an assistant sees. Tools of the plan come from the list of commands of the core. See contracts/tools.md.
import { type CallToolResult, CLIENT_INFO_META_KEY, type Implementation, McpServer, type ServerContext } from "@modelcontextprotocol/server";
import { z } from "zod";
import { version } from "../bridge/messages";
import { listCommands } from "../core";
import type { Door } from "./door";
import { CONNECT, INSTRUCTIONS, NO_PORT, READING, aboutConnecting, whyNot } from "./wording";

/** Without a door, every port was taken. The assistant is then told, rather than finding no tools. */
export function createServer(door: Door | undefined): McpServer {
  const server = new McpServer({ name: "archi", title: "Archi", version }, { instructions: INSTRUCTIONS });

  /** How the assistant calls itself. The newer protocol says it with each request. */
  const nameOf = (context: ServerContext): string => {
    // The SDK has checked it, but doesn't give its type.
    const envelope = context.mcpReq.envelope as { readonly [CLIENT_INFO_META_KEY]?: Implementation } | undefined;
    const client = envelope?.[CLIENT_INFO_META_KEY] ?? server.server.getClientVersion();
    return client?.title ?? client?.name ?? "";
  };

  server.registerTool(
    "connect",
    {
      title: CONNECT.title,
      description: CONNECT.description,
      inputSchema: z.strictObject({ code: z.string().max(200).describe(CONNECT.code) }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ code }, context) => {
      if (!door) return failure(NO_PORT);
      const { text, failed } = aboutConnecting(await door.connect(code, nameOf(context)));
      return failed ? failure(text) : success(text);
    },
  );

  for (const { name, title, description, capability } of listCommands()) {
    if (capability !== "read") continue;
    server.registerTool(
      name,
      { title, description: description + READING, inputSchema: z.strictObject({}), annotations: { readOnlyHint: true, openWorldHint: false } },
      async () => {
        if (!door) return failure(NO_PORT);
        const reply = await door.ask({ action: "read" });
        if (reply.status !== "read") return failure(whyNot(reply));
        const { project, version: seen, selected, mayChange, plan } = reply;
        return success(JSON.stringify({ project, version: seen, selected, mayChange, ...plan }));
      },
    );
  }
  return server;
}

const success = (text: string): CallToolResult => ({ content: [{ type: "text", text }] });
const failure = (text: string): CallToolResult => ({ ...success(text), isError: true });
