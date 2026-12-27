// What the page and the chat's helper say to each other. Both check everything they get. See contracts/chat.md of the chat.
import { z } from "zod";
import { nonce, plain, proof, version } from "./messages";

/** The helper listens on the first free one. The page looks at all of them. */
export const chatPorts: readonly number[] = Array.from({ length: 5 }, (_, index) => 47_120 + index);

/** In characters. Whoever hasn't proved to know the key gets the smaller one. */
export const largest = { beforeProof: 10_000, afterProof: 30_000_000 } as const;

export const LIMITS = {
  /** In one message. */
  files: 5,
  /** Bytes of a file, as the user adds it. */
  file: 10 * 1_024 * 1_024,
  /** Characters of all text files in a message. */
  texts: 200_000,
} as const;

const pairing = z.string().regex(/^[0-9a-f]{32}$/);
const key = z.string().regex(/^[0-9a-f]{64}$/);
/** Shown at both ends, so that the user knows that they belong together. */
const sign = z.string().regex(/^[2-9A-HJ-NP-Z]{4}$/);

const name = z.string().transform((text) => plain(text, 100) || "File");
const file = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("picture"), name, type: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]), data: z.base64() }),
  z.strictObject({ kind: z.literal("text"), name, text: z.string().max(LIMITS.texts) }),
]);
const files = z
  .array(file)
  .max(LIMITS.files)
  .refine((all) => all.reduce((sum, one) => sum + (one.kind === "text" ? one.text.length : 0), 0) <= LIMITS.texts);

export const fromChatPage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("hello"), version: z.literal(version), nonce, pairing: pairing.optional() }),
  z.strictObject({ type: z.literal("proof"), proof }),
  z.strictObject({ type: z.literal("pair"), sign }),
  /** The code of the connection to the plan. */
  z.strictObject({ type: z.literal("start"), code: z.string().max(20) }),
  z.strictObject({ type: z.literal("sign-in") }),
  z.strictObject({ type: z.literal("prompt"), text: z.string(), files }),
  z.strictObject({ type: z.literal("stop") }),
]);

const outcome = z.discriminatedUnion("reason", [
  z.strictObject({ reason: z.literal("finished") }),
  z.strictObject({ reason: z.literal("stopped") }),
  /** `until` in milliseconds since 1970, when the service says it. */
  z.strictObject({ reason: z.literal("limit"), until: z.int().positive().optional() }),
  z.strictObject({ reason: z.literal("offline") }),
  z.strictObject({ reason: z.literal("failed") }),
]);

export const fromHelper = z.union([
  z.strictObject({ type: z.literal("hello"), version: z.literal(version), nonce, proof }),
  /** The page has to be paired. */
  z.strictObject({ type: z.literal("hello"), version: z.literal(version), nonce, unknown: z.literal(true) }),
  z.strictObject({ type: z.literal("paired"), pairing, key }),
  z.strictObject({ type: z.literal("missing"), what: z.enum(["agent", "agent-old", "sign-in"]) }),
  z.strictObject({
    type: z.literal("ready"),
    name: z.string().transform((text) => plain(text, 40) || "Assistant"),
    /** Whether it can look at them. */
    pictures: z.boolean(),
  }),
  z.strictObject({ type: z.literal("text"), text: z.string() }),
  z.strictObject({
    type: z.literal("action"),
    id: z.string().max(200),
    tool: z.string().max(100),
    label: z.string().transform((text) => plain(text, 60) || undefined).optional(),
    state: z.enum(["doing", "done", "failed"]),
  }),
  z.strictObject({ type: z.literal("done"), outcome }),
  z.strictObject({ type: z.literal("ended") }),
]);

export type ChatPageMessage = z.infer<typeof fromChatPage>;
export type HelperMessage = z.infer<typeof fromHelper>;
export type ChatFile = z.infer<typeof file>;
export type Outcome = z.infer<typeof outcome>;
export type Action = Omit<Extract<HelperMessage, { type: "action" }>, "type">;
export type Prompt = Omit<Extract<ChatPageMessage, { type: "prompt" }>, "type">;

/** Nothing when it isn't exactly one of the messages, or is larger than what the other side may send so far. */
export function readChatMessage<Message>(schema: z.ZodType<Message>, text: string, isProved: boolean): Message | undefined {
  if (text.length > (isProved ? largest.afterProof : largest.beforeProof)) return undefined;
  try {
    return schema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}
