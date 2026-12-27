// The pages that the user has allowed to use the chat, in a file that only the user can read. See data-model.md of the chat.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { readPrivate, writePrivate } from "./private-file";

const MOST = 20;

const pairing = z.strictObject({ id: z.string(), key: z.string(), since: z.string() });
export type Pairing = z.infer<typeof pairing>;

export interface Pairings {
  readonly find: (id: string) => Pairing | undefined;
  /** The oldest one goes when there are too many. */
  readonly add: () => Pairing;
}

export function pairingsIn(file: string): Pairings {
  const read = () => readPrivate(file, z.array(pairing)) ?? [];
  return {
    find: (id) => read().find((one) => one.id === id),
    add: () => {
      const added = { id: randomBytes(16).toString("hex"), key: randomBytes(32).toString("hex"), since: new Date().toISOString() };
      writePrivate(file, [...read(), added].slice(-MOST));
      return added;
    },
  };
}
