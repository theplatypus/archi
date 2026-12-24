// The way to the tools, played by a test: it says what the tools say, and keeps what Archi answers.
import type { ByeReason, PageMessage, Request, Result } from "../../src/bridge/messages";
import type { Link, LinkEvents } from "../../src/editor/link";

type WithoutId<R> = R extends unknown ? Omit<R, "id" | "type"> : never;

export class FakeLink implements Link {
  readonly looks: { readonly code: string; readonly on: LinkEvents; closed?: ByeReason }[] = [];
  readonly sent: PageMessage[] = [];
  #requests = 0;

  look(code: string, on: LinkEvents) {
    const look: (typeof this.looks)[number] = { code, on };
    this.looks.push(look);
    return {
      send: (message: PageMessage) => void this.sent.push(message),
      close: (reason: ByeReason) => void (look.closed ??= reason),
    };
  }

  get last() {
    const look = this.looks.at(-1);
    if (!look) throw new Error("Archi isn't looking for tools");
    return look;
  }

  /** Sends a request, and gives the answer if there is one already. */
  ask(request: WithoutId<Request>): Result | undefined {
    const id = ++this.#requests;
    this.last.on.request({ type: "request", id, ...request } as Request);
    return this.answerTo(id);
  }

  answerTo(id: number): Result | undefined {
    const answers = this.sent.flatMap((message) => (message.type === "answer" && message.id === id ? [message.result] : []));
    if (answers.length > 1) throw new Error("Answered twice");
    return answers[0];
  }
}
