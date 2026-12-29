// How the page and the tools know that they talk to the right one: each proves that it knows the code, without
// sending it. Browsers and Node share this cryptography. See contracts/bridge.md.

/** Without the characters that are easily mistaken for another: 0, 1, I and O. */
export const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 12;

/** A new code, in groups of four, for the user to pass on. */
export function makeCode(): string {
  return randomLetters(CODE_LENGTH).replace(/.{4}(?=.)/g, "$&-");
}

/** Five bits each. 256 is a multiple of 32, so every character is as likely. */
export const randomLetters = (count: number): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(count)), (byte) => ALPHABET[byte % ALPHABET.length]).join("");

/** The code in a text, without its dashes. Forgives what an assistant may do to it: lower case, spaces, quotes. */
export function readCode(text: string): string | undefined {
  const code = text.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
  return code.length === CODE_LENGTH && Array.from(code).every((character) => ALPHABET.includes(character)) ? code : undefined;
}

/** A random number, new for each connection, so that a proof can't be used again. */
export const makeNonce = (): string => toHex(crypto.getRandomValues(new Uint8Array(16)));

export interface Facts {
  /** What the two ends are for: the plan, or the chat. A proof for one is none for the other. */
  readonly program?: "archi" | "archi-chat";
  /** Without its dashes. For the chat, the key of the pairing. */
  readonly code: string;
  /** Who proves it. Otherwise one side could send back the proof of the other. */
  readonly role: "page" | "tools";
  readonly pageNonce: string;
  readonly toolsNonce: string;
  /** Otherwise a program on another port could stand in the middle and pass the messages on. */
  readonly port: number;
}

export async function prove(facts: Facts): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.sign("HMAC", await keyOf(facts), linesOf(facts))));
}

export async function isProof(proof: string, facts: Facts): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(proof)) return false;
  const bytes = Uint8Array.from(proof.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
  return crypto.subtle.verify("HMAC", await keyOf(facts), bytes, linesOf(facts));
}

const linesOf = ({ program = "archi", role, pageNonce, toolsNonce, port }: Facts) =>
  new TextEncoder().encode([program, role, pageNonce, toolsNonce, port].join("\n"));

const keyOf = ({ code }: Facts) =>
  crypto.subtle.importKey("raw", new TextEncoder().encode(code), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export const toHex = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
