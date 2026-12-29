// The conversation with the user's own agent, beside the plan. The agent reaches the plan like any other assistant:
// assistant.ts decides what it may do. See data-model.md of the chat.
import type { Action, ChatFile, HelperMessage, Outcome, Prompt } from "../bridge/chat";
import { LIMITS } from "../bridge/chat";
import { listCommands } from "../core";
import type { Assistant, Connection } from "./assistant";
import { type Draw, addFiles, drawPicture } from "./chat-files";

export type Item =
  | { readonly kind: "user"; readonly text: string; readonly files: readonly ChatFile[] }
  | { readonly kind: "agent"; readonly text: string }
  | { readonly kind: "action"; readonly id: string; readonly words: string; readonly state: Action["state"] }
  /** What Archi says. */
  | { readonly kind: "note"; readonly text: string }
  /** The plan at the AI service is used up. With when it goes on. */
  | { readonly kind: "limit"; readonly text: string };

export type Missing = "helper" | "agent" | "agent-old" | "sign-in" | "other-version" | "blocked";

export interface Draft extends Prompt {
  /** Why the last file wasn't added, or the message wasn't sent. */
  readonly problem?: string;
}

export interface Conversation {
  readonly state: "closed" | "starting" | "missing" | "asking" | "ready" | "working" | "ended";
  /** Its name, once it is known. */
  readonly agent?: string;
  /** While the user is asked in the window of the helper: what that window shows too. */
  readonly sign?: string;
  readonly missing?: Missing;
  /** In `asking`, after the first sign-in: the user reads first that the chat uses their plan at the AI service. */
  readonly tellsUse?: true;
  readonly items: readonly Item[];
  /** Written before the agent was ready, or while an earlier one waited. */
  readonly waiting: readonly Prompt[];
  readonly draft: Draft;
}

/** What comes from the helper. */
export interface ChatEvents {
  /** The user is asked in the window of the helper. Without a sign, no longer. */
  readonly pairing: (sign: string | undefined) => void;
  readonly missing: (what: Missing) => void;
  readonly said: (message: Extract<HelperMessage, { type: "ready" | "text" | "action" | "done" }>) => void;
  /** The user hasn't agreed in the window of the helper. */
  readonly refused: () => void;
  /** The agent or the helper is gone. */
  readonly ended: () => void;
}

export interface ChatLine {
  readonly signIn: () => void;
  readonly prompt: (prompt: Prompt) => void;
  readonly stop: () => void;
  /** Ends the agent. */
  readonly close: () => void;
}

/** Replaced by a fake one in tests. */
export interface ChatLink {
  /** Starts the helper and the agent, which then connects to the plan with this code. */
  readonly open: (code: string, on: ChatEvents) => ChatLine;
  /** Whether the user of this browser has read that the chat uses their plan at the AI service. */
  readonly knowsUse: () => boolean;
  readonly noteUse: () => void;
}

const EMPTY: Draft = { text: "", files: [] };
export const NO_CHAT: Conversation = { state: "closed", items: [], waiting: [], draft: EMPTY };

export class Chat {
  readonly #assistant: Assistant;
  readonly #link: ChatLink;
  readonly #tell: (conversation: Conversation) => void;
  #now: Conversation = NO_CHAT;
  #line: ChatLine | undefined;
  /** Counts the attempts, so that nothing from an earlier one is heard. */
  #attempt = 0;
  /** Whether the agent can answer. The user may still have to approve. */
  #isReady = false;
  /** The user was asked to sign in since the chat was started. */
  #wasSignedOut = false;
  #seesPictures = false;
  /** What the agent works on. */
  #sent: Prompt | undefined;
  /** Files are made ready one after the other. */
  #adding = Promise.resolve();
  #isAdding = 0;
  /** Why one of those that are made ready now wasn't added. */
  #refusal: string | undefined;
  /** The user has sent the message before its files were ready. */
  #isSending = false;
  /** Counts the times that the chat was closed, which drops the files that aren't ready. */
  #closings = 0;

  /** `tell` is called after every change. */
  constructor(assistant: Assistant, link: ChatLink, tell: (conversation: Conversation) => void) {
    this.#assistant = assistant;
    this.#link = link;
    this.#tell = tell;
  }

  get conversation(): Conversation {
    return this.#now;
  }

  /** Starts an empty conversation, and ends any other assistant. What is written and not sent stays. */
  open(): void {
    const { state, draft } = this.#now;
    if (state === "closed" || state === "ended") this.#start({ ...NO_CHAT, state: "starting", draft });
  }

  /** After what was missing is there. */
  tryAgain(): void {
    const { state, items, waiting, draft } = this.#now;
    if (state === "missing") this.#start({ state: "starting", items, waiting, draft });
  }

  /** Nothing of it stays. */
  close(): void {
    if (this.#now.state === "closed") return;
    this.#closings++;
    this.#isSending = false;
    this.#leave();
    this.#become(NO_CHAT);
  }

  write(text: string): void {
    if (this.#now.state !== "closed") this.#change({ draft: { text, files: this.#now.draft.files } });
  }

  /** Shows the files above the field, and why one of them can't be there. */
  setFiles(files: readonly ChatFile[], problem?: string): void {
    if (this.#now.state === "closed") return;
    this.#change({ draft: { text: this.#now.draft.text, files: [...files], ...(problem !== undefined && { problem }) } });
  }

  /** Makes files ready and shows them above the field. What can't be added is explained there. */
  addFiles(given: readonly File[], draw: Draw = drawPicture): Promise<void> {
    if (this.#now.state === "closed" || given.length === 0) return this.#adding;
    const closings = this.#closings;
    if (this.#isAdding++ === 0) this.#refusal = undefined;
    this.#adding = this.#adding.then(async () => {
      const isOver = () => closings !== this.#closings;
      const before = isOver() ? [] : this.#now.draft.files;
      const { files, refusal } = await addFiles(before, isOver() ? [] : given, draw);
      this.#isAdding--;
      if (!isOver()) {
        this.#refusal ??= refusal;
        // Some may have been removed or given back meanwhile.
        this.setFiles([...this.#now.draft.files, ...files.slice(before.length)], this.#refusal);
      }
      if (this.#isAdding > 0 || !this.#isSending) return;
      this.#isSending = false;
      // Not without a file that the user believes is there.
      if (this.#refusal === undefined) this.send();
    });
    return this.#adding;
  }

  removeFile(index: number): void {
    this.setFiles(this.#now.draft.files.toSpliced(index, 1));
  }

  /** Sends what is written, or keeps it until its files and the agent are ready. */
  send(): void {
    const { state, draft, items, waiting } = this.#now;
    if (state === "closed" || state === "ended" || state === "working") return;
    if (this.#isAdding > 0) {
      this.#isSending = true;
      return;
    }
    const prompt: Prompt = { text: draft.text.trim(), files: draft.files };
    if (prompt.text === "" && prompt.files.length === 0) return;
    const problem = this.#problemWith(prompt);
    if (problem !== undefined) return this.#change({ draft: { ...draft, problem } });
    this.#change({ draft: EMPTY, items: [...items, { kind: "user", ...prompt }], waiting: [...waiting, prompt] });
    this.#goOn();
  }

  stop(): void {
    if (this.#now.state === "working") this.#line?.stop();
  }

  signIn(): void {
    if (this.#now.missing === "sign-in") this.#line?.signIn();
  }

  /** The user has read that the chat uses their plan at the AI service. */
  understand(): void {
    const { tellsUse, ...rest } = this.#now;
    if (!tellsUse) return;
    this.#link.noteUse();
    this.#become(rest);
  }

  /** The connection to the plan has changed. */
  follow(connection: Connection, hasLeft: boolean): void {
    if (!this.#line) return;
    // The agent may be missed here before its helper can say that it has stopped.
    if (connection.state === "off") return hasLeft ? this.#stopped() : this.#end();
    if (connection.state === "asking") {
      const tellsUse = this.#wasSignedOut && !this.#link.knowsUse();
      this.#change({ state: "asking", agent: connection.name, ...(tellsUse && { tellsUse }) });
    }
    else if (connection.state === "on" && this.#now.state === "asking") {
      const { tellsUse: _, ...rest } = this.#now;
      this.#become({ ...rest, state: this.#isReady ? "ready" : "starting" });
      this.#goOn();
    }
  }

  #start(conversation: Conversation): void {
    // Its own agent first, so that only another assistant is said to give way.
    this.#leave();
    const attempt = ++this.#attempt;
    const current =
      <Given extends unknown[]>(hear: (...given: Given) => void) =>
      (...given: Given) => {
        if (attempt === this.#attempt) hear(...given);
      };
    this.#assistant.giveWay();
    this.#isReady = false;
    this.#wasSignedOut = false;
    this.#become(conversation);
    const code = this.#assistant.open();
    if (code === undefined) throw new Error("Another assistant is still connected");
    this.#line = this.#link.open(code, {
      pairing: current((sign) => {
        const { sign: _, ...rest } = this.#now;
        this.#become(sign === undefined ? rest : { ...rest, sign });
      }),
      missing: current((what) => this.#miss(what)),
      said: current((message) => this.#hear(message)),
      refused: current(() => this.#end("Archi Chat didn’t let this page in. Nobody saw your plan. You can start again in half a minute.")),
      ended: current(() => this.#stopped()),
    });
  }

  #miss(missing: Missing): void {
    // The helper goes on after the user has signed in. Everything else starts again.
    if (missing !== "sign-in") this.#leave();
    else this.#wasSignedOut = true;
    // Also in the middle of a chat, when the service doesn't accept the user any more.
    this.#isReady = false;
    if (this.#sent) this.#giveBack();
    const { sign: _, ...rest } = this.#now;
    this.#become({ ...rest, state: "missing", missing });
  }

  #hear(message: Parameters<ChatEvents["said"]>[0]): void {
    if (message.type === "ready") {
      if (this.#isReady) return;
      this.#isReady = true;
      this.#seesPictures = message.pictures;
      const { missing: _, sign: __, ...rest } = this.#now;
      const isApproved = this.#assistant.connection.state === "on";
      const state = isApproved ? "ready" : rest.state === "asking" ? "asking" : "starting";
      this.#become({ ...rest, state, agent: message.name });
      this.#goOn();
    } else if (this.#now.state !== "working") return;
    else if (message.type === "text") this.#addText(message.text);
    else if (message.type === "action") this.#showAction(message);
    else this.#finish(message.outcome);
  }

  /** The next message that waits, when the agent has nothing else to do. */
  #goOn(): void {
    const [prompt, ...waiting] = this.#now.waiting;
    if (this.#now.state !== "ready" || !prompt) return;
    const problem = this.#problemWith(prompt);
    if (problem !== undefined) {
      this.#giveBack();
      return this.#change({ draft: { ...this.#now.draft, problem } });
    }
    this.#sent = prompt;
    this.#change({ state: "working", waiting });
    this.#line?.prompt(prompt);
  }

  #problemWith({ files }: Prompt): string | undefined {
    if (files.length > LIMITS.files) return `A message can have ${LIMITS.files} files. Remove some of them.`;
    const hasPicture = files.some(({ kind }) => kind === "picture");
    return hasPicture && this.#isReady && !this.#seesPictures ? `${this.#name} can’t look at pictures. Remove them, and describe what they show.` : undefined;
  }

  #addText(text: string): void {
    const { items } = this.#now;
    const last = items.at(-1);
    this.#change({ items: last?.kind === "agent" ? [...items.slice(0, -1), { kind: "agent", text: last.text + text }] : [...items, { kind: "agent", text }] });
  }

  #showAction({ id, tool, label, state }: Action): void {
    const { items } = this.#now;
    // Codex may use the number of a call again in a later answer.
    const at = items.findLastIndex((item) => item.kind === "action" && item.id === id && item.state === "doing");
    const before = items[at];
    if (before?.kind === "action") this.#change({ items: items.with(at, { ...before, state }) });
    else this.#change({ items: [...items, { kind: "action", id, words: wordsFor(tool, label), state }] });
  }

  #finish(outcome: Outcome): void {
    if (outcome.reason === "finished") this.#sent = undefined;
    else this.#giveBack(outcome.reason === "stopped");
    this.#change({ state: "ready", items: [...this.#settled(), ...notesFor(outcome, this.#name)] });
    this.#goOn();
  }

  /** What wasn't done goes back into the field, before what the user has written since. */
  #giveBack(isStopped = false): void {
    const { draft, waiting } = this.#now;
    const back = [...(this.#sent && !isStopped ? [this.#sent] : []), ...waiting];
    this.#sent = undefined;
    if (back.length === 0) return;
    const text = [...back.map((prompt) => prompt.text), draft.text].filter((part) => part !== "").join("\n");
    this.#change({ waiting: [], draft: { text, files: [...back.flatMap(({ files }) => files), ...draft.files] } });
  }

  /** Nothing is being done any more. */
  #settled(): Item[] {
    return this.#now.items.map((item) => (item.kind === "action" && item.state === "doing" ? { ...item, state: "failed" } : item));
  }

  /** The conversation stays on screen. */
  #stopped(): void {
    this.#end(`${this.#name} has stopped. Your plan is safe, with everything it had done.`);
  }

  #end(note?: string): void {
    const wasAsking = this.#now.state === "asking";
    this.#leave();
    this.#giveBack();
    const { missing: _, sign: __, tellsUse: ___, ...rest } = this.#now;
    const text = note ?? (wasAsking ? `You refused. ${this.#name} saw nothing of your plan.` : `${this.#name} is disconnected.`);
    this.#become({ ...rest, state: "ended", items: [...this.#settled(), { kind: "note", text }] });
  }

  /** Ends the agent and its connection to the plan. */
  #leave(): void {
    this.#attempt++;
    const line = this.#line;
    // First, so that the end of the connection isn't taken for the agent's.
    this.#line = undefined;
    this.#isReady = false;
    line?.close();
    if (!line) return;
    this.#assistant.disconnect();
    this.#assistant.closePanel();
  }

  get #name(): string {
    return this.#now.agent ?? "The assistant";
  }

  #change(change: Partial<Conversation>): void {
    this.#become({ ...this.#now, ...change });
  }

  #become(conversation: Conversation): void {
    this.#now = conversation;
    this.#tell(conversation);
  }
}

const TITLES = new Map<string, string>([
  ...listCommands().map(({ name, title }) => [name, title] as const),
  ["describe-plan", "Look at the plan"],
  ["try-change", "Try it first"],
  ["change-plan", "Change the plan"],
  ["undo-change", "Undo the last change"],
]);

/** Archi's own words. Only the label of a change comes from the agent. */
function wordsFor(tool: string, label: string | undefined): string {
  const name = tool.replaceAll("_", "-");
  return (name === "change-plan" ? label : undefined) ?? TITLES.get(name) ?? "Use Archi";
}

function notesFor(outcome: Outcome, name: string): Item[] {
  const back = "Your request is back in the field below.";
  switch (outcome.reason) {
    case "finished":
      return [];
    case "stopped":
      return [{ kind: "note", text: "Stopped. What was already done stays, and undo takes it back." }];
    case "limit": {
      const until = outcome.until === undefined ? "" : `${name} can answer again ${whenOf(outcome.until)}. `;
      return [{ kind: "limit", text: `${until}${back}` }];
    }
    case "offline":
      return [{ kind: "note", text: `${name} can’t be reached. Check your internet connection. ${back}` }];
    case "failed":
      return [{ kind: "note", text: `${name} couldn’t answer. ${back}` }];
  }
}

/** Only the time when it is today. */
function whenOf(until: number): string {
  const date = new Date(until);
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday ? `at ${time}` : `on ${date.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} at ${time}`;
}
