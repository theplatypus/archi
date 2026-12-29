// A page, played by the test, and a relay whose memory can be lost.
import { expect } from "vitest";
import { type OnlinePageMessage, type RelayMessage, number } from "../../src/bridge/relay";
import { type Kept, type Line, Room } from "../../src/relay/room";

export const place = "K7QF2M9XPD4RK7QF";
export const patience = { unused: 600_000, away: 120_000, connect: 40_000, answer: 25_000 };

/** The relay at one place. */
export class PretendRelay {
  /** What the host has written down, as text, as a host would. */
  stored: string | undefined;
  /** Everything it has ever written. */
  readonly written: string[] = [];
  readonly #place: string;
  room: Room;

  constructor(at = place) {
    this.#place = at;
    this.room = this.#start();
  }

  get kept(): Kept | undefined {
    return this.stored === undefined ? undefined : (JSON.parse(this.stored) as Kept);
  }

  /** The memory is gone. The ways to pages may outlive it. */
  restart(line?: Line): void {
    this.room = this.#start(line);
  }

  #start(line?: Line): Room {
    const keep = (kept: Kept | undefined) => {
      this.stored = kept && JSON.stringify(kept);
      if (this.stored !== undefined) this.written.push(this.stored);
    };
    return new Room(() => this.#place, { keep, patience }, this.kept, line);
  }
}

export class PretendPage implements Line {
  readonly heard: RelayMessage[] = [];
  isClosed = false;
  pass: string | undefined;
  readonly #relay: PretendRelay;

  constructor(relay: PretendRelay) {
    this.#relay = relay;
  }

  readonly say = (message: RelayMessage): void => {
    expect(this.isClosed, "Nothing is said to a page that is gone").toBe(false);
    this.heard.push(message);
    if (message.type === "ready") this.pass = message.pass ?? this.pass;
  };
  readonly hangUp = (): void => {
    this.isClosed = true;
  };

  send(message: OnlinePageMessage | string): Promise<void> {
    return this.#relay.room.hear(this, typeof message === "string" ? message : JSON.stringify(message));
  }

  hello(pass?: string): Promise<void> {
    return this.send({ type: "hello", number, ...(pass === undefined ? {} : { pass }) });
  }

  lose(): Promise<void> {
    this.isClosed = true;
    return this.#relay.room.lost(this);
  }

  /** The same page, over a new way. */
  async comeBack(): Promise<PretendPage> {
    const page = new PretendPage(this.#relay);
    page.pass = this.pass;
    await page.hello(this.pass);
    return page;
  }

  get last(): RelayMessage | undefined {
    return this.heard.at(-1);
  }

  /** The number of the latest request. */
  get asked(): number {
    const request = this.heard.findLast((message) => message.type === "request");
    if (!request) throw new Error("The page wasn't asked");
    return request.id;
  }
}
