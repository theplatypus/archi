// The rules of one connection between a page and an assistant. Knows nothing of the host, and never holds a code or a
// plan. Requests are passed on once and never sent again. See specs/006-online-version/data-model.md.
import { type Permission, type Request, type Result, largestMessage, readMessage } from "../bridge/messages";
import { makeNonce, toHex } from "../bridge/proof";
import { type OnlinePageMessage, type RelayByeReason, type RelayMessage, fromOnlinePage, helloWithOtherNumber, makeKey, nameIn } from "../bridge/relay";
import type { KeyedOutcome, KeyedReply } from "../mcp/wording";
import { LIMITS, Rates } from "./limits";

/** In milliseconds. Assistants give up after a minute, some earlier. */
const PATIENCE = { unused: 10 * 60_000, away: 2 * 60_000, connect: 40_000, answer: 25_000 };

/** All that outlives the memory of the relay. The pass and the key are only there as hashes. */
export interface Kept {
  readonly state: "open" | "asking" | "on";
  readonly pass: string;
  readonly key?: string;
  /** How the assistant calls itself, until the user has answered. */
  readonly name?: string;
  readonly permission?: Permission;
  /** When a code that nobody uses ends. */
  readonly unusedUntil?: number;
  /** When a page that is away has been away for too long. */
  readonly awayUntil?: number;
}

/** The way to one page. */
export interface Line {
  readonly say: (message: RelayMessage) => void;
  readonly hangUp: () => void;
}

interface Surroundings {
  /** Nothing when the connection has ended: everything is then forgotten. */
  readonly keep: (kept: Kept | undefined) => void;
  readonly patience?: typeof PATIENCE;
  readonly now?: () => number;
}

type WithoutId<R> = R extends unknown ? Omit<R, "id" | "type"> : never;

/** What the user has answered. Nothing when they refused, or the connection has ended. */
type Decided = (outcome: { readonly permission: Permission } | undefined) => void;

export class Room {
  readonly #place: () => string;
  readonly #keep: Surroundings["keep"];
  readonly #patience: typeof PATIENCE;
  readonly #now: () => number;
  readonly #rates = new Rates(LIMITS.requests);
  readonly #messages = new Rates(LIMITS.messages);
  readonly #permissions = new Rates(LIMITS.permissions);
  readonly #questions = new Map<number, (reply: KeyedReply) => void>();
  // Not from 1: after the relay has lost its memory, a late answer could be taken for the one to another request.
  #lastId = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  /** Whoever waits for the user. */
  #waiting: Decided[] = [];
  #kept: Kept | undefined;
  #line: Line | undefined;
  /** One message after the other, because checking a pass takes a moment. */
  #last: Promise<unknown> = Promise.resolve();

  /** `place` is asked for once an assistant connects. With what was kept, and the way to the page if it has outlived the relay's memory. */
  constructor(place: () => string, { keep, patience = PATIENCE, now = Date.now }: Surroundings, kept?: Kept, line?: Line) {
    this.#place = place;
    this.#keep = keep;
    this.#patience = patience;
    this.#now = now;
    this.#kept = kept;
    this.#line = line;
    // Nobody has said that the page was lost.
    if (kept && !line && kept.awayUntil === undefined) this.#change({ ...kept, awayUntil: now() + patience.away });
  }

  /** When `tick` has something to do. */
  get until(): number | undefined {
    const times = [this.#kept?.unusedUntil, this.#kept?.awayUntil].filter((time) => time !== undefined);
    return times.length === 0 ? undefined : Math.min(...times);
  }

  isCurrent(line: Line): boolean {
    return line === this.#line;
  }

  /** Something that a page says. */
  hear(line: Line, text: string): Promise<void> {
    return this.#next(async () => {
      this.tick();
      if (line !== this.#line) return this.#welcome(line, text);
      if (!this.#messages.allows("page", this.#now())) return this.#end("too-many");
      const message = readMessage(fromOnlinePage, text);
      if (!message || !this.#isExpected(message)) this.#end("wrong");
    });
  }

  /** The way to a page is gone, without a goodbye. */
  lost(line: Line): Promise<void> {
    return this.#next(() => {
      if (line !== this.#line || !this.#kept) return;
      this.#line = undefined;
      this.#giveUpQuestions();
      this.#change({ ...this.#kept, awayUntil: this.#now() + this.#patience.away });
    });
  }

  /** Ends what has waited for too long. */
  tick(): void {
    if (this.until !== undefined && this.#now() >= this.until) this.#end("too-late");
  }

  /** The assistant has the code of this place. It works once. */
  async connect(name: string): Promise<KeyedOutcome> {
    const key = makeKey(this.#place());
    const hash = await hashOf(key);
    // Nothing may wait between here and the change, or two assistants could use the same code.
    this.tick();
    if (this.#kept?.state !== "open") return { status: "no-code" };
    if (!this.#line) return { status: "away" };
    const { unusedUntil: _, ...kept } = this.#kept;
    const asking = { ...kept, state: "asking", key: hash, name: nameIn(name) } as const;
    this.#change(asking);
    this.#line.say({ type: "asking", name: asking.name });
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.#waiting = this.#waiting.filter((tell) => tell !== decided);
        resolve({ status: "waiting", key });
      }, this.#patience.connect);
      const decided: Decided = (outcome) => {
        clearTimeout(timer);
        resolve(outcome ? { status: "connected", permission: outcome.permission, key } : { status: "refused" });
      };
      this.#waiting.push(decided);
    });
  }

  async ask(key: string, request: WithoutId<Request>): Promise<KeyedReply> {
    const hash = await hashOf(key);
    this.tick();
    if (this.#kept?.key !== hash) return { status: "not-connected" };
    if (!this.#rates.allows("requests", this.#now()) || this.#questions.size >= LIMITS.atOnce) return { status: "too-many" };
    if (this.#kept.state !== "on") return { status: "waiting" };
    if (!this.#line) return { status: "away" };
    const line = this.#line;
    this.#lastId++;
    const message = { type: "request", id: this.#lastId, ...request } as Request;
    if (JSON.stringify(message).length > largestMessage) return { status: "too-large" };
    return new Promise((resolve) => {
      const end = (reply: KeyedReply) => {
        clearTimeout(timer);
        this.#questions.delete(message.id);
        resolve(reply);
      };
      const timer = setTimeout(() => end({ status: "no-answer" }), this.#patience.answer);
      this.#questions.set(message.id, end);
      line.say(message);
    });
  }

  /** A page that is new here. Whatever it says, it can't disturb the one that is connected. */
  async #welcome(line: Line, text: string): Promise<void> {
    const other = helloWithOtherNumber(text);
    if (other) {
      // It will never understand this relay, so its assistant doesn't have to wait for it.
      if (await this.#hasPass(other.pass)) this.#end("other-number");
      return dismiss(line, "other-number");
    }
    const hello = readMessage(fromOnlinePage, text);
    if (hello?.type !== "hello") return dismiss(line, "wrong");
    if (hello.pass === undefined) {
      if (this.#kept) return dismiss(line, "wrong");
      const pass = makeNonce();
      const hash = await hashOf(pass);
      this.#line = line;
      this.#change({ state: "open", pass: hash, unusedUntil: this.#now() + this.#patience.unused });
      return line.say({ type: "ready", pass });
    }
    if (!this.#kept) return dismiss(line, "too-late");
    if (!(await this.#hasPass(hello.pass))) return dismiss(line, "wrong");
    // The connection may have ended while the pass was checked.
    const kept: Kept | undefined = this.#kept;
    if (!kept) return dismiss(line, "too-late");
    // The page knows that its old way is lost before the relay does.
    this.#line?.hangUp();
    this.#giveUpQuestions();
    this.#line = line;
    const { awayUntil: _, ...back } = kept;
    this.#change(back);
    line.say({ type: "ready" });
    if (back.state === "asking") line.say({ type: "asking", name: nameIn(back.name ?? "") });
  }

  async #hasPass(pass: string | undefined): Promise<boolean> {
    return pass !== undefined && (await hashOf(pass)) === this.#kept?.pass;
  }

  /** Does what a message asks. False when it has no place at this point. */
  #isExpected(message: OnlinePageMessage): boolean {
    const kept = this.#kept;
    if (!kept) return false;
    switch (message.type) {
      case "hello":
        return false;
      case "approved": {
        // Also said again by a page that comes back, as it can't know whether the first one arrived.
        if (kept.state === "open") return false;
        const { name: _, ...rest } = kept;
        if (kept.state === "asking") this.#change({ ...rest, state: "on", permission: message.permission });
        else this.#allow(kept, message.permission);
        this.#decide({ permission: message.permission });
        return true;
      }
      case "permission":
        if (kept.state !== "on") return false;
        this.#allow(kept, message.permission);
        return true;
      case "answer":
        // One that comes too late has nobody waiting for it.
        this.#questions.get(message.id)?.(message.result satisfies Result);
        return true;
      case "bye":
        this.#end();
        return true;
    }
  }

  #allow(kept: Kept, permission: Permission): void {
    if (kept.permission === permission) return;
    if (this.#permissions.allows("page", this.#now())) this.#change({ ...kept, permission });
    else this.#end("too-many");
  }

  #change(kept: Kept): void {
    this.#kept = kept;
    this.#keep(kept);
  }

  #decide(outcome: { readonly permission: Permission } | undefined): void {
    for (const tell of this.#waiting.splice(0)) tell(outcome);
  }

  /** What was sent may have been done all the same. */
  #giveUpQuestions(): void {
    for (const end of this.#questions.values()) end({ status: "no-answer" });
  }

  #end(reason?: RelayByeReason): void {
    const line = this.#line;
    this.#line = undefined;
    this.#giveUpQuestions();
    this.#decide(undefined);
    if (this.#kept) {
      this.#kept = undefined;
      this.#keep(undefined);
    }
    if (line && reason) dismiss(line, reason);
    else line?.hangUp();
  }

  #next(what: () => void | Promise<void>): Promise<void> {
    const next = this.#last.then(what);
    this.#last = next.catch(() => {});
    return next;
  }
}

function dismiss(line: Line, reason: RelayByeReason): void {
  line.say({ type: "bye", reason });
  line.hangUp();
}

async function hashOf(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}
