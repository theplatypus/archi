// How much and how often. In memory only, and counted roughly: it keeps one from stopping the others, no more.
// See "Limits" in specs/006-online-version/data-model.md.

export const LIMITS = {
  /** On one connection, in a minute. */
  requests: 120,
  /** On one connection, that wait for an answer. */
  atOnce: 4,
  /** What a page says on one connection, in a minute. Twice as much as it has to answer. */
  messages: 240,
  /** Changes of what the assistant may do, in a minute. Each one is written down, and the host allows only so many writes. */
  permissions: 20,
  /** New connections of pages from one visitor, in a minute. */
  pages: 20,
  /** From one address, in a minute. */
  wrongCodes: 60,
};

const MINUTE = 60_000;

interface Minute {
  readonly since: number;
  count: number;
}

/** So many a minute for each of them, from the first one on. */
export class Rates {
  // In the order in which their minutes began.
  readonly #minutes = new Map<string, Minute>();
  readonly #most: number;
  readonly #mostInMemory: number;

  constructor(most: number, mostInMemory = 10_000) {
    this.#most = most;
    this.#mostInMemory = mostInMemory;
  }

  get size(): number {
    return this.#minutes.size;
  }

  isOver(who: string, now: number): boolean {
    this.forget(now);
    return (this.#minutes.get(who)?.count ?? 0) >= this.#most;
  }

  count(who: string, now: number): void {
    this.forget(now);
    const minute = this.#minutes.get(who);
    if (minute) {
      minute.count++;
      return;
    }
    const [oldest] = this.#minutes.keys();
    if (oldest !== undefined && this.#minutes.size >= this.#mostInMemory) this.#minutes.delete(oldest);
    this.#minutes.set(who, { since: now, count: 1 });
  }

  /** Counts it too, unless there were too many. */
  allows(who: string, now: number): boolean {
    if (this.isOver(who, now)) return false;
    this.count(who, now);
    return true;
  }

  /** Whoever was counted more than a minute ago. */
  forget(now: number): void {
    for (const [who, { since }] of this.#minutes) {
      if (now - since < MINUTE) return;
      this.#minutes.delete(who);
    }
  }
}
