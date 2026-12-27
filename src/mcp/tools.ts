// What an assistant sees. Tools of the plan come from the list of commands of the core. See contracts/tools.md.
import { type CallToolResult, CLIENT_INFO_META_KEY, type Implementation, type JsonSchemaValidator, McpServer, type ServerContext, fromJsonSchema, type jsonSchemaValidator } from "@modelcontextprotocol/server";
import { z } from "zod";
import { version } from "../bridge/messages";
import { type Capability, type CommandInfo, listCommands } from "../core";
import type { Door, Reply } from "./door";
import { CHANGE, CHANGING, CHAT_INSTRUCTIONS, CHAT_IS_OVER, CONNECT, INSTRUCTIONS, NO_PORT, NO_VERSION, READING, type Sent, TRY, UNDO, VERSION, aboutConnecting, whyNot } from "./wording";

/** The way to the plan. The chat's helper connects by itself, so its tools can't. */
type Way = Pick<Door, "ask"> & Partial<Pick<Door, "connect">>;

/** Without a way, every port was taken. The assistant is then told, rather than finding no tools. */
export function createServer(door: Way | undefined, commands: readonly CommandInfo[] = listCommands()): McpServer {
  const isChat = door !== undefined && door.connect === undefined;
  const server = new McpServer({ name: "archi", title: "Archi", version }, { instructions: isChat ? CHAT_INSTRUCTIONS : INSTRUCTIONS });
  const answer = (reply: Reply, sent?: Sent) => (isChat && reply.status === "not-connected" ? failure(CHAT_IS_OVER) : answerFor(reply, sent));

  /** How the assistant calls itself. The newer protocol says it with each request. */
  const nameOf = (context: ServerContext): string => {
    // The SDK has checked it, but doesn't give its type.
    const envelope = context.mcpReq.envelope as { readonly [CLIENT_INFO_META_KEY]?: Implementation } | undefined;
    const client = envelope?.[CLIENT_INFO_META_KEY] ?? server.server.getClientVersion();
    return client?.title ?? client?.name ?? "";
  };

  if (!isChat) {
    server.registerTool(
      "connect",
      {
        title: CONNECT.title,
        description: CONNECT.description,
        inputSchema: z.strictObject({ code: z.string().max(200).describe(CONNECT.code) }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ code }, context) => {
        if (!door?.connect) return failure(NO_PORT);
        const { text, failed } = aboutConnecting(await door.connect(code, nameOf(context)));
        return failed ? failure(text) : success(text);
      },
    );
  }

  for (const { name, title, description, capability, inputSchema } of commands) {
    if (capability === "read") {
      server.registerTool(name, { title, description: description + READING, inputSchema: z.strictObject({}), annotations: LOOKS }, async () => {
        if (!door) return failure(NO_PORT);
        return answer(await door.ask({ action: "read" }));
      });
      continue;
    }
    server.registerTool(
      name,
      { title, description: description + CHANGING, inputSchema: withVersion(inputSchema), annotations: changes(capability) },
      async ({ version: seen, ...input }) => {
        if (!door) return failure(NO_PORT);
        if (typeof seen !== "string" || seen.length > 100) return failure(NO_VERSION);
        return answer(await door.ask({ action: "change", version: seen, commands: [{ name, input }] }), { count: 1 });
      },
    );
  }

  const names = commands.flatMap(({ name, capability }) => (capability === "read" ? [] : [name]));
  const list = z.array(z.strictObject({ name: z.enum(names), input: z.record(z.string(), z.unknown()) })).min(1).max(200);
  const seen = z.string().max(100).describe(VERSION);

  server.registerTool(
    "change-plan",
    {
      title: CHANGE.title,
      description: CHANGE.description,
      inputSchema: z.strictObject({ version: seen, label: z.string().describe(CHANGE.label), commands: list.describe(CHANGE.commands) }),
      annotations: changes("delete"),
    },
    async (change) => {
      if (!door) return failure(NO_PORT);
      return answer(await door.ask({ action: "change", ...change }), { count: change.commands.length });
    },
  );

  server.registerTool(
    "try-change",
    {
      title: TRY.title,
      description: TRY.description,
      inputSchema: z.strictObject({ version: seen, commands: list.describe(TRY.commands) }),
      annotations: LOOKS,
    },
    async (change) => {
      if (!door) return failure(NO_PORT);
      return answer(await door.ask({ action: "try", ...change }), { count: change.commands.length, isTry: true });
    },
  );

  server.registerTool(
    "undo-change",
    {
      title: UNDO.title,
      description: UNDO.description,
      inputSchema: z.strictObject({ version: seen }),
      annotations: changes("delete"),
    },
    async (change) => {
      if (!door) return failure(NO_PORT);
      return answer(await door.ask({ action: "undo", ...change }), { count: 1 });
    },
  );
  return server;
}

const LOOKS = { readOnlyHint: true, openWorldHint: false };
const changes = (capability: Capability) => ({
  readOnlyHint: false,
  destructiveHint: capability === "delete" || capability === "replace",
  openWorldHint: false,
});

const UNCHECKED: jsonSchemaValidator = {
  getValidator: <T>(): JsonSchemaValidator<T> => (input) => ({ valid: true, data: input as T, errorMessage: undefined }),
};

/**
 * The inputs of a command, and the version. The assistant sees them, but Archi checks them, so that wrong ones are
 * explained like any other refusal.
 */
function withVersion(schema: object) {
  const { properties, required = [], ...rest } = schema as { readonly properties?: object; readonly required?: readonly string[] };
  return fromJsonSchema<Record<string, unknown>>(
    { ...rest, type: "object", properties: { ...properties, version: { type: "string", maxLength: 100, description: VERSION } }, required: [...required, "version"] },
    UNCHECKED,
  );
}

function answerFor(reply: Reply, sent?: Sent): CallToolResult {
  switch (reply.status) {
    case "read": {
      const { project, version: seen, selected, mayChange, plan } = reply;
      return success(JSON.stringify({ project, version: seen, selected, mayChange, ...plan }));
    }
    case "changed":
    case "tried":
    case "undone": {
      const { status: _, ...result } = reply;
      return success(JSON.stringify(result));
    }
    default:
      return failure(whyNot(reply, sent));
  }
}

const success = (text: string): CallToolResult => ({ content: [{ type: "text", text }] });
const failure = (text: string): CallToolResult => ({ ...success(text), isError: true });
