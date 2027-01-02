// What the page and the tools say to each other. Both check everything they get. See contracts/bridge.md.
import { z } from "zod";
import { version } from "../../package.json";

/** Of Archi and its tools. They only talk when it is the same. */
export { version };

/** The tools listen on the first free one. The page looks at all of them. */
export const ports: readonly number[] = /* @__PURE__ */ Array.from({ length: 10 }, (_, index) => 47_100 + index);

/** In characters. */
export const largestMessage = 1_000_000;

/** One line of plain text, without characters that can't be seen, and cut when it is too long. */
export function plain(text: string, longest: number): string {
  const characters = Array.from(text.replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim());
  return characters.length > longest ? `${characters.slice(0, longest - 1).join("")}…` : characters.join("");
}

export const nonce = z.string().regex(/^[0-9a-f]{32}$/);
export const proof = z.string().regex(/^[0-9a-f]{64}$/);
export const id = z.int().positive();
export const permission = z.enum(["change", "look"]);
/** The session and revision of a plan, in one text. */
const planVersion = z.string().max(100);
const ids = z.array(z.string());
const plan = z.record(z.string(), z.unknown());

const command = z.strictObject({ name: z.string().max(100), input: z.unknown().optional() });
const commands = z.array(command).min(1).max(200);
const label = z.string().transform((text) => plain(text, 60) || undefined);

const bye = z.strictObject({
  type: z.literal("bye"),
  reason: z.enum(["refused", "disconnected", "replaced", "wrong-code", "other-version"]),
});

export const request = z.discriminatedUnion("action", [
  z.strictObject({ type: z.literal("request"), id, action: z.literal("read"), /** The one to give in full. All of them without it. */ floor: z.string().max(100).optional() }),
  z.strictObject({ type: z.literal("request"), id, action: z.literal("change"), version: planVersion, label: label.optional(), commands }),
  z.strictObject({ type: z.literal("request"), id, action: z.literal("try"), version: planVersion, commands }),
  z.strictObject({ type: z.literal("request"), id, action: z.literal("undo"), version: planVersion }),
]);

/** For a new step: a point in the level on its side that got a height. */
const raised = z.strictObject({ step: z.string(), x: z.number(), y: z.number() });

/** One for each floor that the change is about, with the ids on it. Everything on it is there when the floor itself is new or gone. */
const floors = z.array(z.strictObject({ floor: z.string(), created: ids, removed: ids, raised: z.array(raised).min(1).optional(), isNew: z.literal(true).optional(), isGone: z.literal(true).optional() }));

/** Since the change, a piece covers an opening, or one of both is too tall for the ceiling. Never a reason to refuse it. */
const warning = z
  .strictObject({ floor: z.string(), piece: z.string().optional(), opening: z.string().optional(), message: z.string() })
  .refine(({ piece, opening }) => piece !== undefined || opening !== undefined);
const warnings = z.array(warning);

const selected = z.union([
  z.strictObject({ id: z.string(), kind: z.enum(["wall", "partition", "door", "window", "plain", "piece", "step"]) }),
  /** A level has no id. This point is in it. */
  z.strictObject({ kind: z.literal("level"), x: z.number(), y: z.number() }),
]);

export const result = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("read"),
    version: planVersion,
    project: z.string(),
    /** The floor that the user sees. What is selected is on it. */
    shown: z.string(),
    selected: z.array(selected),
    mayChange: z.boolean(),
    plan,
  }),
  z.strictObject({ status: z.literal("changed"), version: planVersion, floors, warnings }),
  z.strictObject({ status: z.literal("tried"), floors, warnings, plan }),
  z.strictObject({ status: z.literal("undone"), version: planVersion, label: z.string() }),
  z.strictObject({
    status: z.literal("refused"),
    /** Its place in the list, from 0. */
    command: z.int().min(0),
    name: z.string(),
    refusal: z.looseObject({ code: z.string(), message: z.string() }),
  }),
  z.strictObject({ status: z.literal("look-only") }),
  z.strictObject({ status: z.literal("lock-apart") }),
  z.strictObject({ status: z.literal("outdated") }),
  z.strictObject({ status: z.literal("busy") }),
  z.strictObject({ status: z.literal("nothing-to-undo") }),
]);

export const fromTools = z.union([
  z.strictObject({
    type: z.literal("hello"),
    version: z.literal(version),
    nonce,
    name: z.string().transform((text) => plain(text, 40) || "Assistant"),
    proof,
  }),
  request,
  bye,
]);

export const fromPage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("hello"), version: z.literal(version), nonce }),
  z.strictObject({ type: z.literal("proof"), proof }),
  z.strictObject({ type: z.literal("approved"), permission }),
  z.strictObject({ type: z.literal("permission"), permission }),
  z.strictObject({ type: z.literal("answer"), id, result }),
  bye,
]);

export type ToolsMessage = z.infer<typeof fromTools>;
export type PageMessage = z.infer<typeof fromPage>;
export type Permission = z.infer<typeof permission>;
export type Request = z.infer<typeof request>;
export type Result = z.infer<typeof result>;
export type ByeReason = z.infer<typeof bye>["reason"];

/** Nothing when it isn't exactly one of the messages. */
export function readMessage<Message>(schema: z.ZodType<Message>, text: string): Message | undefined {
  return text.length > largestMessage ? undefined : schema.safeParse(parse(text)).data;
}

const hello = z.looseObject({ type: z.literal("hello"), version: z.string().max(20).regex(/^\d+\.\d+\.\d+$/) });

/** The version of the other side, when its first message says that it isn't ours. */
export function otherVersion(text: string): string | undefined {
  const given = text.length > largestMessage ? undefined : hello.safeParse(parse(text)).data?.version;
  return given === version ? undefined : given;
}

/** Whether another version is older than this one, and is therefore the one to update. */
export function isOlder(other: string): boolean {
  const [theirs, ours] = [other, version].map((text) => text.split(".").map(Number));
  const at = theirs?.findIndex((number, index) => number !== ours?.[index]) ?? -1;
  return (theirs?.[at] ?? 0) < (ours?.[at] ?? 0);
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
