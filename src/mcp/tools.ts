// What an assistant sees. Tools of the plan come from the list of commands of the core. See contracts/tools.md.
import { type CallToolResult, CLIENT_INFO_META_KEY, type Implementation, type JsonSchemaValidator, McpServer, type ServerContext, fromJsonSchema, type jsonSchemaValidator } from "@modelcontextprotocol/server";
import { z } from "zod";
import { version } from "../bridge/messages";
import { type Capability, type CommandInfo, ID_PATTERN, listCommands } from "../core";
import type { Ask, Door } from "./door";
import {
  CHANGE,
  CHANGING,
  CHAT_INSTRUCTIONS,
  CHAT_IS_OVER,
  CONNECT,
  CONNECT_ONLINE,
  INSTRUCTIONS,
  KEY,
  type KeyedOutcome,
  type KeyedReply,
  NO_PORT,
  NO_VERSION,
  ONLINE_INSTRUCTIONS,
  READING,
  type Sent,
  TRY,
  UNDO,
  VERSION,
  aboutConnecting,
  aboutConnectingOnline,
  whyNot,
  whyNotOnline,
} from "./wording";

/** The way to the plan. The chat's helper connects by itself, so its tools can't. */
type LocalWay = Pick<Door, "ask"> & Partial<Pick<Door, "connect">>;

/** The way through the relay. Nobody stays connected there, so a key comes with each call. */
export interface KeyedWay {
  readonly connectWithKey: (code: string, name: string) => Promise<KeyedOutcome>;
  /** The key as the assistant gave it. It may be anything. */
  readonly askWithKey: (key: string, request: Ask) => Promise<KeyedReply>;
}

type Way = LocalWay | KeyedWay;
const isKeyed = (way: Way): way is KeyedWay => "askWithKey" in way;

/** Without a way, every port was taken. The assistant is then told, rather than finding no tools. */
export function createServer(door: Way | undefined, commands: readonly CommandInfo[] = listCommands()): McpServer {
  const keyed = door && isKeyed(door) ? door : undefined;
  const local = door && !isKeyed(door) ? door : undefined;
  const isChat = local !== undefined && local.connect === undefined;
  const server = new McpServer(
    { name: "archi", title: "Archi", version },
    { instructions: keyed ? ONLINE_INSTRUCTIONS : isChat ? CHAT_INSTRUCTIONS : INSTRUCTIONS },
  );
  /** Passes a request on, and says what came of it. */
  const ask = async (key: unknown, request: Ask, sent?: Sent): Promise<CallToolResult> => {
    if (keyed) return answerFor(await keyed.askWithKey(typeof key === "string" ? key : "", request), whyNotOnline, sent);
    if (!local) return failure(NO_PORT);
    const reply = await local.ask(request);
    return isChat && reply.status === "not-connected" ? failure(CHAT_IS_OVER) : answerFor(reply, whyNot, sent);
  };
  /** What every tool but `connect` takes too, when the way needs it. */
  const key = keyed ? { key: z.string().max(200).describe(KEY) } : {};

  /** How the assistant calls itself. The newer protocol says it with each request. */
  const nameOf = (context: ServerContext): string => {
    // The SDK has checked it, but doesn't give its type.
    const envelope = context.mcpReq.envelope as { readonly [CLIENT_INFO_META_KEY]?: Implementation } | undefined;
    const client = envelope?.[CLIENT_INFO_META_KEY] ?? server.server.getClientVersion();
    return client?.title ?? client?.name ?? "";
  };

  if (keyed) {
    server.registerTool(
      "connect",
      {
        title: CONNECT_ONLINE.title,
        description: CONNECT_ONLINE.description,
        inputSchema: z.strictObject({
          code: z.string().max(200).describe(CONNECT_ONLINE.code),
          assistant: z.string().max(200).describe(CONNECT_ONLINE.assistant).optional(),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ code, assistant }, context) => {
        const { text, failed } = aboutConnectingOnline(await keyed.connectWithKey(code, assistant?.trim() || nameOf(context)));
        return failed ? failure(text) : success(text);
      },
    );
  } else if (!isChat) {
    server.registerTool(
      "connect",
      {
        title: CONNECT.title,
        description: CONNECT.description,
        inputSchema: z.strictObject({ code: z.string().max(200).describe(CONNECT.code) }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ code }, context) => {
        if (!local?.connect) return failure(NO_PORT);
        const { text, failed } = aboutConnecting(await local.connect(code, nameOf(context)));
        return failed ? failure(text) : success(text);
      },
    );
  }

  for (const { name, title, description, capability, inputSchema } of commands) {
    if (capability === "read") {
      const { properties = {} } = inputSchema as { readonly properties?: { readonly floor?: { readonly description?: string } } };
      const floor = properties.floor ? { floor: z.string().regex(ID_PATTERN).describe(properties.floor.description ?? "").optional() } : {};
      server.registerTool(name, { title, description: description + READING, inputSchema: z.strictObject({ ...floor, ...key }), annotations: LOOKS }, async (given) => {
        const { key: theirs, floor: only } = given as { readonly key?: string; readonly floor?: string };
        return ask(theirs, { action: "read", ...(only === undefined ? {} : { floor: only }) });
      });
      continue;
    }
    server.registerTool(
      name,
      { title, description: description + CHANGING, inputSchema: withVersion(inputSchema, keyed !== undefined), annotations: changes(capability) },
      async (given) => {
        const { version: seen, ...rest } = given;
        const { key: _, ...withoutKey } = rest;
        if (!door) return failure(NO_PORT);
        if (typeof seen !== "string" || seen.length > 100) return failure(NO_VERSION);
        return ask(given.key, { action: "change", version: seen, commands: [{ name, input: keyed ? withoutKey : rest }] }, { count: 1 });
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
      inputSchema: z.strictObject({ ...key, version: seen, label: z.string().describe(CHANGE.label), commands: list.describe(CHANGE.commands) }),
      annotations: changes("delete"),
    },
    async ({ key: given, ...change }) => ask(given, { action: "change", ...change }, { count: change.commands.length }),
  );

  server.registerTool(
    "try-change",
    {
      title: TRY.title,
      description: TRY.description,
      inputSchema: z.strictObject({ ...key, version: seen, commands: list.describe(TRY.commands) }),
      annotations: LOOKS,
    },
    async ({ key: given, ...change }) => ask(given, { action: "try", ...change }, { count: change.commands.length, isTry: true }),
  );

  server.registerTool(
    "undo-change",
    {
      title: UNDO.title,
      description: UNDO.description,
      inputSchema: z.strictObject({ ...key, version: seen }),
      annotations: changes("delete"),
    },
    async ({ key: given, ...change }) => ask(given, { action: "undo", ...change }, { count: 1 }),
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
 * The inputs of a command, the key if the way needs one, and the version. The assistant sees them, but Archi checks them, so that wrong ones are
 * explained like any other refusal.
 */
function withVersion(schema: object, needsKey: boolean) {
  const { properties, required = [], ...rest } = schema as { readonly properties?: object; readonly required?: readonly string[] };
  const seen = { type: "string", maxLength: 100, description: VERSION } as const;
  const added: Record<string, object> = needsKey ? { key: { type: "string", maxLength: 200, description: KEY }, version: seen } : { version: seen };
  return fromJsonSchema<Record<string, unknown>>(
    { ...rest, type: "object", properties: { ...properties, ...added }, required: [...required, ...Object.keys(added)] },
    UNCHECKED,
  );
}

function answerFor(reply: KeyedReply, explain: typeof whyNotOnline, sent?: Sent): CallToolResult {
  switch (reply.status) {
    case "read": {
      const { project, version: seen, shown, selected, mayChange, plan } = reply;
      return success(JSON.stringify({ project, version: seen, shown, selected, mayChange, ...plan }));
    }
    case "changed":
    case "tried":
    case "undone": {
      const { status: _, ...result } = reply;
      return success(JSON.stringify(result));
    }
    default:
      return failure(explain(reply, sent));
  }
}

const success = (text: string): CallToolResult => ({ content: [{ type: "text", text }] });
const failure = (text: string): CallToolResult => ({ ...success(text), isError: true });
