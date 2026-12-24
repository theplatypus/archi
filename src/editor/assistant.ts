// The assistant that works on the open plan: whether it is connected, and what it may do. Everything it asks for is
// allowed or refused here, whatever its tools say. See data-model.md of the MCP server.
import type { ByeReason, Permission, Request, Result } from "../bridge/messages";
import { makeCode } from "../bridge/proof";
import { type Agent, type CommandResult, type Transaction, call, capabilityOf } from "../core";
import { changesBetween } from "./changes";
import type { Line, Link } from "./link";
import { type Editor, projectName } from "./store";

export type Connection =
  | { readonly state: "off" }
  /** Waiting for an assistant that knows the code. */
  | { readonly state: "code"; readonly code: string; readonly otherVersion?: string }
  /** One knows it. The user has to approve. */
  | { readonly state: "asking"; readonly name: string; readonly permission: Permission }
  | { readonly state: "on"; readonly name: string; readonly permission: Permission };

type Selected = Extract<Result, { status: "read" }>["selected"][number];

export class Assistant {
  readonly #editor: Editor;
  readonly #link: Link;
  readonly #tell: (connection: Connection) => void;
  #connection: Connection = { state: "off" };
  #line: Line | undefined;
  /** Counts the attempts, so that nothing from an earlier one is heard. */
  #attempt = 0;

  /** `tell` is called after every change of the connection. */
  constructor(editor: Editor, link: Link, tell: (connection: Connection) => void) {
    this.#editor = editor;
    this.#link = link;
    this.#tell = tell;
  }

  get connection(): Connection {
    return this.#connection;
  }

  /** Shows a new code and looks for the tools. */
  open(): void {
    if (this.#connection.state !== "off") return;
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
      request: current((request) => this.#hear(request)),
      gone: current(() => {
        const was = this.#connection;
        this.#end();
        if (was.state === "on") this.#editor.announce(`${was.name} is disconnected`);
      }),
    });
  }

  /** Ends an attempt. A connection stays. */
  closePanel(): void {
    if (this.#connection.state === "code") this.#end("disconnected");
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

  setPermission(permission: Permission): void {
    const { state } = this.#connection;
    if (state !== "asking" && state !== "on") return;
    this.#become({ ...this.#connection, permission });
    if (state === "on") this.#line?.send({ type: "permission", permission });
  }

  /** Without a reason, the tools are already gone. */
  #end(reason?: ByeReason): void {
    this.#attempt++;
    if (reason) this.#line?.close(reason);
    this.#line = undefined;
    this.#become({ state: "off" });
  }

  #become(connection: Connection): void {
    this.#connection = connection;
    this.#tell(connection);
  }

  /** Before approval, nothing is answered. */
  #hear(request: Request): void {
    if (this.#connection.state !== "on") return;
    const { name, permission } = this.#connection;
    const result = this.#answer(request, { kind: "agent", name }, permission);
    this.#line?.send({ type: "answer", id: request.id, result });
  }

  #answer(request: Request, origin: Agent, permission: Permission): Result {
    if (request.action === "read") return this.#read(origin, permission);
    const mayChange = permission === "change";
    const { session } = this.#editor;
    const seen = readVersion(request.version);
    if (request.action === "undo") {
      if (!mayChange) return { status: "look-only" };
      const answer = seen ? session.undoOwn({ origin, ...seen }) : undefined;
      if (answer?.status === "undone") {
        this.#editor.announce(`${origin.name}: Undo “${answer.label}”`);
        return { status: "undone", version: this.#version, label: answer.label };
      }
      return { status: answer?.status === "not-yours" ? "nothing-to-undo" : "outdated" };
    }

    const { commands, action } = request;
    const capabilities = commands.map(({ name }) => capabilityOf(name));
    if (action === "change" && !mayChange && capabilities.some((capability) => capability !== "read")) return { status: "look-only" };
    // A lock is never hidden inside another change.
    const locks = capabilities.filter((capability) => capability === "lock").length;
    if (locks > 0 && locks < commands.length) return { status: "lock-apart" };
    if (!seen) return { status: "outdated" };

    const { plan: before } = session;
    const transaction: Transaction = { origin, ...seen, commands };
    const answer =
      action === "try"
        ? session.run({ ...transaction, commands: [...commands, call("describe-plan", {})], dryRun: true })
        : session.run(request.label === undefined ? transaction : { ...transaction, label: request.label });
    if (answer.status === "outdated") return { status: "outdated" };
    if (answer.status === "refused") {
      const { command, refusal } = answer;
      return { status: "refused", command, name: commands[command]?.name ?? "", refusal: { ...refusal } };
    }
    const changes = together(answer.results);
    if (action === "change") {
      // Another wall can have the id of the one that was selected.
      if (capabilities.includes("replace")) this.#editor.select([]);
      else this.#editor.deselect(changes.removed);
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
    const { plan, selection, opening: openingId } = this.#editor.getState();
    const opening = plan.openings.get(openingId ?? "");
    const walls = selection.flatMap((id) => plan.walls.get(id) ?? []);
    return [...walls, ...(opening ? [opening] : [])].map(({ id, kind }) => ({ id, kind }));
  }

  get #version(): string {
    const { id, revision } = this.#editor.session;
    return `${id}.${revision}`;
  }
}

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
