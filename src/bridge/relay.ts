// What the online page and the relay say to each other, and how an assistant finds its page. Both check everything
// they get. See specs/006-online-version/contracts/relay.md.
import { z } from "zod";
import { id, largestMessage, nonce, permission, plain, request, result } from "./messages";
import { ALPHABET, randomLetters } from "./proof";

/** Goes up with any change in these messages, or in the name, the inputs or the meaning of a command. */
export const number = 2;

/** The page sends the first one every 30 seconds. The relay's host answers with the second without waking the relay. */
export const signOfLife = { ask: "ping", answer: "pong" } as const;

const PLACE_LENGTH = 16;
/** The place, and 26 random characters, which are 130 bits. */
const KEY_LENGTH = PLACE_LENGTH + 26;

const bye = z.strictObject({
  type: z.literal("bye"),
  reason: z.enum(["refused", "disconnected", "too-late", "other-number", "full", "too-many", "wrong"]),
});

export const fromRelay = z.union([
  /** The pass is only there for a new connection. A page that comes back has it already. */
  z.strictObject({ type: z.literal("ready"), pass: nonce.optional() }),
  z.strictObject({ type: z.literal("asking"), name: z.string().transform(nameIn) }),
  request,
  bye,
]);

export const fromOnlinePage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("hello"), number: z.literal(number), pass: nonce.optional() }),
  z.strictObject({ type: z.literal("approved"), permission }),
  z.strictObject({ type: z.literal("permission"), permission }),
  z.strictObject({ type: z.literal("answer"), id, result }),
  bye,
]);

export type RelayMessage = z.infer<typeof fromRelay>;
export type OnlinePageMessage = z.infer<typeof fromOnlinePage>;
export type RelayByeReason = z.infer<typeof bye>["reason"];

/** How an assistant is called when it asks to connect. */
export function nameIn(text: string): string {
  return plain(text, 40) || "Assistant";
}

const otherHello = z.looseObject({ type: z.literal("hello"), number: z.int(), pass: nonce.optional().catch(undefined) });

/** The first message of a page whose messages have another number. Only its pass still counts. */
export function helloWithOtherNumber(text: string): { readonly pass?: string | undefined } | undefined {
  if (text.length > largestMessage) return undefined;
  let given: unknown;
  try {
    given = JSON.parse(text);
  } catch {
    return undefined;
  }
  const hello = otherHello.safeParse(given).data;
  return hello && hello.number !== number ? { pass: hello.pass } : undefined;
}

/** Where the page with this code waits. Says nothing about the code. Takes it without its dashes, as `readCode` gives it. */
export async function placeOf(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`archi-relay:${code}`));
  const bits = Array.from(new Uint8Array(digest, 0, 10), (byte) => byte.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{5}/g) ?? []).map((five) => ALPHABET[Number.parseInt(five, 2)]).join("");
}

export const isPlace = (text: string): boolean => text.length === PLACE_LENGTH && isOfAlphabet(text);

/** What an assistant passes with each call. It begins with the place, so that the relay finds the page without a list. */
export const makeKey = (place: string): string => place + randomLetters(KEY_LENGTH - PLACE_LENGTH);

/** The key in a text, and its place. Forgives what an assistant may do to it: lower case, spaces, quotes. */
export function readKey(text: string): { readonly key: string; readonly place: string } | undefined {
  const key = text.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
  return key.length === KEY_LENGTH && isOfAlphabet(key) ? { key, place: key.slice(0, PLACE_LENGTH) } : undefined;
}

const isOfAlphabet = (text: string) => Array.from(text).every((character) => ALPHABET.includes(character));
