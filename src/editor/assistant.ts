// The assistant that works on the open plan: whether it is connected, and what it may do. Everything it asks for is
// allowed or refused here, whatever its tools say. See data-model.md of the MCP server.
import type { ByeReason, Permission, Request, Result } from "../bridge/messages";
import { makeCode } from "../bridge/proof";
import { type Agent, type CommandResult, type Plan, type Step, type Transaction, call, capabilityOf, newCoverings } from "../core";
import { changesBetween } from "./changes";
import type { Line, Link, Trouble } from "./link";
import { type Editor, isGesture, projectName } from "./store";

export type Connection =
  | { readonly state: "off" }
  /** Waiting for an assistant that knows the code. */
  | { readonly state: "code"; readonly code: string; readonly otherVersion?: string; readonly isBlocked?: boolean; readonly isOpening?: boolean }
  /** There is no way to an assistant. The user can try again. Only in the page for the web, like `isInterrupted`. */
  | { readonly state: "trouble"; readonly trouble: Trouble }
  /** One knows it. The user has to approve. */
  | { readonly state: "asking"; readonly name: string; readonly permission: Permission; readonly isInterrupted?: boolean }
  | { readonly state: "on"; readonly name: string; readonly permission: Permission; readonly isInterrupted?: boolean };

type Selected = Extract<Result, { status: "read" }>["selected"][number];

/** Milliseconds that a change waits for the end of a gesture. */
const WAITS_FOR = 10_000;

export class Assistant {
  readonly #editor: Editor;
  readonly #link: Link;
  readonly #tell: (connection: Connection, hasLeft: boolean) => void;
  #connection: Connection = { state: "off" };
  #line: Line | undefined;
  /** Counts the attempts, so that nothing from an earlier one is heard. */
  #attempt = 0;
  /** Changes that wait for the end of a gesture, first come first served, and what gives up. */
  readonly #waiting = new Map<Request, ReturnType<typeof setTimeout>>();
  #stopWatching: (() => void) | undefined;
  /** The walls, openings and pieces that each of its steps has removed, and those that it created. */
  readonly #touched = new WeakMap<Step, readonly string[]>();

  /** `tell` is called after every change of the connection. `hasLeft` when the assistant ended it, and not the user. */
  constructor(editor: Editor, link: Link, tell: (connection: Connection, hasLeft: boolean) => void) {
    this.#editor = editor;
    this.#link = link;
    this.#tell = tell;
  }

  get connection(): Connection {
    return this.#connection;
  }

  /** Looks for tools that know a new code, and gives it. Without one when an assistant is there already. */
  open(): string | undefined {
    if (this.#connection.state !== "off" && this.#connection.state !== "trouble") return undefined;
    const attempt = ++this.#attempt;
    const current =
      <Given extends unknown[]>(hear: (...given: Given) => void) =>
      (...given: Given) => {
        if (attempt === this.#attempt) hear(...given);
      };
    const code = makeCode();
    this.#become({ state: "code", code });
    this.#line = this.#link.look(code, {
      proved: current((name) => {
        if (this.#connection.state === "code") this.#become({ state: "asking", name, permission: "change" });
      }),
      otherVersion: current((otherVersion) => {
        if (this.#connection.state === "code") this.#become({ ...this.#connection, otherVersion });
      }),
      blocked: current((isBlocked) => {
        const was = this.#connection;
        if (was.state === "code" && (was.isBlocked ?? false) !== isBlocked) this.#become({ ...was, isBlocked });
      }),
      request: current((request) => this.#hear(request)),
      gone: current(() => {
        const was = this.#connection;
        this.#end();
        if (was.state === "on") this.#editor.announce(`${was.name} is disconnected`);
      }),
      opening: current((isOpening) => {
        const was = this.#connection;
        if (was.state === "code" && (was.isOpening ?? false) !== isOpening) this.#become({ ...was, isOpening });
      }),
      interrupted: current((isInterrupted) => {
        const was = this.#connection;
        if (was.state !== "asking" && was.state !== "on") return;
        this.#become({ ...was, isInterrupted });
        this.#editor.announce(isInterrupted ? `Connection to ${was.name} lost. Archi is trying again` : `${was.name} is connected again`);
      }),
      failed: current((trouble) => {
        const was = this.#connection;
        this.#forget();
        this.#become({ state: "trouble", trouble }, true);
        if (was.state === "on") this.#editor.announce(`${was.name} is disconnected`);
      }),
      tooLarge: current(() => this.#editor.announce("This home is too large to be sent to an assistant")),
    });
    return code;
  }

  /** Ends an attempt. A connection stays. */
  closePanel(): void {
    const { state } = this.#connection;
    if (state === "code" || state === "trouble") this.#end("disconnected");
    else this.refuse();
  }

  approve(): void {
    if (this.#connection.state !== "asking") return;
    this.#become({ ...this.#connection, state: "on" });
    this.#line?.send({ type: "approved", permission: this.#connection.permission });
  }

  refuse(): void {
    if (this.#connection.state === "asking") this.#end("refused");
  }

  disconnect(): void {
    if (this.#connection.state === "on") this.#end("disconnected");
  }

  /** Ends whatever is there, because the chat takes its place, and says so. */
  giveWay(): void {
    const { state } = this.#connection;
    if (state === "on" || state === "asking") {
      const { name } = this.#connection as Extract<Connection, { name: string }>;
      this.#editor.announce(`${name} is disconnected. The chat takes its place`);
    }
    this.disconnect();
    this.closePanel();
    this.#editor.closeAssistant();
  }

  setPermission(permission: Permission): void {
    const { state } = this.#connection;
    if (state !== "asking" && state !== "on") return;
    this.#become({ ...this.#connection, permission });
    if (state === "on") this.#line?.send({ type: "permission", permission });
  }

  /** Without a reason, the tools are already gone. */
  #end(reason?: ByeReason): void {
    if (reason) this.#line?.close(reason);
    this.#forget();
    this.#become({ state: "off" }, reason === undefined);
  }

  #forget(): void {
    this.#attempt++;
    for (const timer of this.#waiting.values()) clearTimeout(timer);
    this.#waiting.clear();
    this.#stopWatching?.();
    this.#line = undefined;
  }

  #become(connection: Connection, hasLeft = false): void {
    this.#connection = connection;
    this.#tell(connection, hasLeft);
  }

  /** Before approval, nothing is answered. */
  #hear(request: Request): void {
    if (this.#connection.state !== "on") return;
    const changes = request.action === "change" || request.action === "undo";
    const isBusy = this.#waiting.size > 0 || isGesture(this.#editor.getState().mode);
    if (changes && isBusy && !forbidden(request, this.#connection.permission)) this.#wait(request);
    else this.#reply(request);
  }

  #reply(request: Request): void {
    if (this.#connection.state !== "on") return;
    const { name, permission } = this.#connection;
    this.#send(request, forbidden(request, permission) ?? this.#answer(request, { kind: "agent", name }, permission));
  }

  #send({ id }: Request, result: Result): void {
    this.#line?.send({ type: "answer", id, result });
  }

  #wait(request: Request): void {
    const giveUp = () => {
      this.#waiting.delete(request);
      this.#send(request, { status: "busy" });
    };
    this.#waiting.set(request, setTimeout(giveUp, WAITS_FOR));
    if (this.#stopWatching) return;
    // Letting go first ends the gesture, and then changes the plan. The change comes after both.
    const stop = this.#editor.subscribe(() => queueMicrotask(() => this.#goOn()));
    this.#stopWatching = () => {
      stop();
      this.#stopWatching = undefined;
    };
  }

  /** Answers what has waited, until there is another gesture. */
  #goOn(): void {
    for (const [request, timer] of this.#waiting) {
      if (isGesture(this.#editor.getState().mode)) return;
      clearTimeout(timer);
      this.#waiting.delete(request);
      this.#reply(request);
    }
    this.#stopWatching?.();
  }

  /** For what is allowed. */
  #answer(request: Request, origin: Agent, permission: Permission): Result {
    if (request.action === "read") return this.#read(origin, permission);
    const { session } = this.#editor;
    const seen = readVersion(request.version);
    if (request.action === "undo") {
      const step = session.history.done.at(-1);
      const undo = () => (seen ? session.undoOwn({ origin, ...seen }) : undefined);
      const answer = this.#editor.letAssistant(undo, () => (step && this.#touched.get(step)) ?? []);
      if (answer?.status === "undone") {
        this.#editor.announce(`${origin.name}: Undo “${answer.label}”`);
        return { status: "undone", version: this.#version, label: answer.label };
      }
      return { status: answer?.status === "not-yours" ? "nothing-to-undo" : "outdated" };
    }

    const { commands, action } = request;
    if (!seen) return { status: "outdated" };

    const { plan: before } = session;
    const isNew = commands.some(({ name }) => capabilityOf(name) === "replace");
    const goneIn = (removed: readonly string[]) => (isNew ? idsOf(before) : removed);
    const transaction: Transaction = { origin, ...seen, commands };
    const answer =
      action === "try"
        ? session.run({ ...transaction, commands: [...commands, call("describe-plan", {})], dryRun: true })
        : this.#editor.letAssistant(
            () => session.run(request.label === undefined ? transaction : { ...transaction, label: request.label }),
            (given) => {
              if (given.status !== "accepted") return [];
              const { created, removed } = together(given.results);
              const gone = goneIn(removed);
              const step = session.history.done.at(-1);
              if (step) this.#touched.set(step, [...gone, ...created]);
              return gone;
            },
          );
    if (answer.status === "outdated") return { status: "outdated" };
    if (answer.status === "refused") {
      const { command, refusal } = answer;
      return { status: "refused", command, name: commands[command]?.name ?? "", refusal: { ...refusal } };
    }
    const changed = together(answer.results);
    const warnings = newCoverings(before, answer.plan, goneIn(changed.removed)).map((covering) => ({ ...covering }));
    const changes = { ...changed, warnings };
    if (action === "change") {
      const step = session.history.done.at(-1);
      if (step && session.plan !== before) this.#editor.announce(`${origin.name}: ${step.label}`, changesBetween(before, session.plan));
      return { status: "changed", version: this.#version, ...changes };
    }
    return { status: "tried", ...changes, plan: answer.results.at(-1)?.data as Record<string, unknown> };
  }

  #read(origin: Agent, permission: Permission): Result {
    const answer = this.#editor.session.run({ commands: [call("describe-plan", {})], origin });
    if (answer.status !== "accepted") throw new Error("The plan can't be described");
    return {
      status: "read",
      version: this.#version,
      project: projectName(this.#editor.getState()),
      selected: this.#selected(),
      mayChange: permission === "change",
      plan: answer.results[0]?.data as Record<string, unknown>,
    };
  }

  #selected(): Selected[] {
    const { plan, selection, opening: openingId, piece: pieceId } = this.#editor.getState();
    const piece = plan.pieces.get(pieceId ?? "");
    if (piece) return [{ id: piece.id, kind: "piece" }];
    const opening = plan.openings.get(openingId ?? "");
    const walls = selection.flatMap((id) => plan.walls.get(id) ?? []);
    return [...walls, ...(opening ? [opening] : [])].map(({ id, kind }) => ({ id, kind }));
  }

  get #version(): string {
    const { id, revision } = this.#editor.session;
    return `${id}.${revision}`;
  }
}

/** Why a request isn't allowed, whatever the plan. */
function forbidden(request: Request, permission: Permission): Result | undefined {
  if (request.action === "read") return undefined;
  if (request.action === "undo") return permission === "look" ? { status: "look-only" } : undefined;
  const capabilities = request.commands.map(({ name }) => capabilityOf(name));
  const isChange = request.action === "change" && capabilities.some((capability) => capability !== "read");
  if (isChange && permission === "look") return { status: "look-only" };
  // A lock is never hidden inside another change.
  const locks = capabilities.filter((capability) => capability === "lock").length;
  return locks > 0 && locks < capabilities.length ? { status: "lock-apart" } : undefined;
}

/** Another wall, opening or piece can take one of these ids later. */
const idsOf = ({ walls, openings, pieces }: Plan): string[] => [...walls.keys(), ...openings.keys(), ...pieces.keys()];

/** The session and revision in the version of a plan. Nothing when it isn't one that Archi has given. */
function readVersion(text: string): { sessionId: string; baseRevision: number } | undefined {
  const [, sessionId, revision] = /^([^.]+)\.(0|[1-9]\d*)$/.exec(text) ?? [];
  return sessionId === undefined ? undefined : { sessionId, baseRevision: Number(revision) };
}

/** What several commands have created and removed in the end. An id that was used again is in both. */
function together(results: readonly CommandResult[]): { created: string[]; removed: string[] } {
  const created = new Set<string>();
  const removed = new Set<string>();
  for (const result of results) {
    for (const id of result.removed) if (!created.delete(id)) removed.add(id);
    for (const id of result.created) created.add(id);
  }
  return { created: [...created], removed: [...removed] };
}
