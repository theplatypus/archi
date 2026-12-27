// The helper itself: one at a time, for all the pages of this version, as long as one of them is there.
import { type ConversationSettings, converse } from "./conversation";
import { type DoorSettings, openChatDoor } from "./door";
import { pairingsIn } from "./pairings";

/** Milliseconds without a page, after the start and later. */
const LONELY = { first: 15_000, later: 2_000 };

export interface HelperSettings extends ConversationSettings {
  /** The file of the pages that the user has allowed. */
  readonly pairings: string;
  readonly ask: DoorSettings["ask"];
  readonly doorPatience?: DoorSettings["patience"];
}

export async function runHelper({ pairings, ask, doorPatience, ...conversation }: HelperSettings): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const leave = () => {
    if (door && door !== "running") door.close();
    process.exit();
  };
  const waitFor = (time: number) => {
    clearTimeout(timer);
    timer = setTimeout(leave, time);
  };
  const door = await openChatDoor({
    pairings: pairingsIn(pairings),
    ask,
    serve: (visitor) => converse(visitor, conversation),
    counted: (pages) => (pages === 0 ? waitFor(LONELY.later) : clearTimeout(timer)),
    ...(doorPatience && { patience: doorPatience }),
  });
  if (!door || door === "running") return leave();
  waitFor(LONELY.first);
  // The keepers end the agents as soon as this program is gone.
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, leave);
}
