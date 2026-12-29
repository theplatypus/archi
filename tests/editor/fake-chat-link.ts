// The chat's helper and its agent, played by a test.
import type { Prompt } from "../../src/bridge/chat";
import type { ChatEvents, ChatLink } from "../../src/editor/chat";

export class FakeChatLink implements ChatLink {
  readonly opened: { readonly code: string; readonly on: ChatEvents; isClosed: boolean }[] = [];
  readonly prompts: Prompt[] = [];
  stops = 0;
  signIns = 0;
  isUseKnown = false;

  open(code: string, on: ChatEvents) {
    const line = { code, on, isClosed: false };
    this.opened.push(line);
    return {
      signIn: () => {
        this.signIns++;
      },
      prompt: (prompt: Prompt) => void this.prompts.push(prompt),
      stop: () => {
        this.stops++;
      },
      close: () => void (line.isClosed = true),
    };
  }

  knowsUse() {
    return this.isUseKnown;
  }

  noteUse() {
    this.isUseKnown = true;
  }

  get last() {
    const line = this.opened.at(-1);
    if (!line) throw new Error("The chat hasn't been opened");
    return line;
  }
}
