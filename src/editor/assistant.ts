// The assistant that works on the open plan: whether it is connected, and what it may do. Everything it asks for is
// allowed or refused here, whatever its tools say. See data-model.md of the MCP server.
import { type ByeReason, type Permission, type Request, type Result, largestMessage } from "../bridge/messages";
import { makeCode } from "../bridge/proof";
import { type Agent, type CommandResult, type Home, type Plan, type Point, type Step, type Transaction, call, capabilityOf, coveringsIn, findFloor, floorName, floorsChanged, levelAt, newCoverings, newTooTall } from "../core";
import { changesBetween } from "./changes";
import { whereChanged } from "./floors";
import type { Line, Link, Trouble } from "./link";
import { type Editor, type Gone, isGesture, projectName } from "./store";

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
  /** What each of its steps has changed on the floors. */
  readonly #changed = new WeakMap<Step, readonly FloorChange[]>();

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

  #send(request: Request, result: Result): void {
    const { id } = request;
    if (JSON.stringify({ type: "answer", id, result }).length <= largestMessage) {
      this.#line?.send({ type: "answer", id, result });
      return;
    }
    // A change was made all the same. Without an answer, the assistant is told to read the plan again.
    if (result.status !== "read" && result.status !== "tried") return;
    const { home } = this.#editor.session;
    const isOneByOne = request.action === "read" && request.floor === undefined && home.floors.length > 1;
    if (!isOneByOne) this.#editor.announce(`${TOO_LARGE} to an assistant`);
    const instead = isOneByOne
      ? `at once. Read one floor at a time: ${home.floors.map(({ id: floor }) => `${floor} is ${floorName(home, floor)}`).join(", ")}.`
      : "to an assistant. The user can only go on without one.";
    this.#line?.send({ type: "answer", id, result: { status: "refused", command: 0, name: "describe-plan", refusal: { code: "too-large", message: `${TOO_LARGE} ${instead}` } } });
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
    if (request.action === "read") return this.#read(origin, permission, request.floor);
    const { session } = this.#editor;
    const { home: before } = session;
    const { floor: shown } = this.#editor.getState();
    const seen = readVersion(request.version);
    if (request.action === "undo") {
      const step = session.history.done.at(-1);
      const changed = (step && this.#changed.get(step)) ?? [];
      const undo = () => (seen ? session.undoOwn({ origin, ...seen }) : undefined);
      // What was there before comes back, also where something else has its id.
      const gone: Gone = {
        floors: changed.flatMap(({ floor, isNew }) => (isNew ? [floor] : [])),
        parts: changed.flatMap(({ floor, gone: parts, created }) => (floor === shown ? [...parts, ...created] : [])),
      };
      const answer = this.#editor.letAssistant(undo, () => gone);
      if (answer?.status === "undone") {
        this.#announce(`${origin.name}: Undo “${answer.label}”`, before, shown, gone);
        return { status: "undone", version: this.#version, label: answer.label };
      }
      return { status: answer?.status === "not-yours" ? "nothing-to-undo" : "outdated" };
    }

    const { commands, action } = request;
    if (!seen) return { status: "outdated" };

    const transaction: Transaction = { origin, ...seen, commands };
    let gone: Gone = { floors: [], parts: [] };
    const answer =
      action === "try"
        ? session.run({ ...transaction, commands: [...commands, call("describe-plan", {})], dryRun: true })
        : this.#editor.letAssistant(
            () => session.run(request.label === undefined ? transaction : { ...transaction, label: request.label }),
            (given) => {
              if (given.status !== "accepted") return gone;
              const changed = changesIn(before, commands, given.results);
              const step = session.history.done.at(-1);
              if (step) this.#changed.set(step, changed);
              gone = { floors: changed.flatMap(({ floor, isGone }) => (isGone ? [floor] : [])), parts: changed.find(({ floor }) => floor === shown)?.gone ?? [] };
              return gone;
            },
          );
    if (answer.status === "outdated") return { status: "outdated" };
    if (answer.status === "refused") {
      const { command, refusal } = answer;
      return { status: "refused", command, name: commands[command]?.name ?? "", refusal: { ...refusal } };
    }
    const changed = changesIn(before, commands, answer.results);
    const changes = { floors: toldOf(before, answer.home, changed), warnings: warningsIn(before, answer.home, changed) };
    if (action === "change") {
      const step = session.history.done.at(-1);
      const [was, now] = [findFloor(before, shown), findFloor(session.home, shown)];
      const marks = was && now && !gone.floors.includes(shown) ? changesBetween(was.plan, now.plan) : undefined;
      if (step && session.home !== before) this.#announce(`${origin.name}: ${step.label}`, before, shown, gone, marks);
      return { status: "changed", version: this.#version, ...changes };
    }
    return { status: "tried", ...changes, plan: answer.results.at(-1)?.data as Record<string, unknown> };
  }

  /** Says where, when the user doesn't see all of it. `shown` is the floor that they saw before. */
  #announce(what: string, before: Home, shown: string, gone: Gone, marks?: ReturnType<typeof changesBetween>): void {
    const { home, floor } = this.#editor.getState();
    const isGone = gone.floors.includes(shown) || !findFloor(home, shown);
    this.#editor.announce(what + whereChanged(before, home, shown, floor, isGone), marks);
  }

  #read(origin: Agent, permission: Permission, floor?: string): Result {
    const answer = this.#editor.session.run({ commands: [call("describe-plan", floor === undefined ? {} : { floor })], origin });
    if (answer.status === "refused") return { status: "refused", command: 0, name: "describe-plan", refusal: { ...answer.refusal } };
    if (answer.status !== "accepted") throw new Error("The plan can't be described");
    return {
      status: "read",
      version: this.#version,
      project: projectName(this.#editor.getState()),
      shown: this.#editor.getState().floor,
      selected: this.#selected(),
      mayChange: permission === "change",
      plan: answer.results[0]?.data as Record<string, unknown>,
    };
  }

  #selected(): Selected[] {
    const { plan, selection, opening: openingId, piece: pieceId, step, level } = this.#editor.getState();
    if (step && plan.steps.has(step.id)) return [{ id: step.id, kind: "step" }];
    if (level && levelAt(plan, level)) return [{ kind: "level", x: level.x, y: level.y }];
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

const TOO_LARGE = "This home is too large to be sent";

/** Another wall, opening, piece or step can take one of these ids later. */
const idsOf = ({ walls, openings, pieces, steps }: Plan): string[] => [...walls.keys(), ...openings.keys(), ...pieces.keys(), ...steps.keys()];

/** The session and revision in the version of a plan. Nothing when it isn't one that Archi has given. */
function readVersion(text: string): { sessionId: string; baseRevision: number } | undefined {
  const [, sessionId, revision] = /^([^.]+)\.(0|[1-9]\d*)$/.exec(text) ?? [];
  return sessionId === undefined ? undefined : { sessionId, baseRevision: Number(revision) };
}

type Raised = { readonly step: string } & Point;

interface FloorChange {
  readonly floor: string;
  /** An id that was used again is in both. */
  readonly created: readonly string[];
  readonly removed: readonly string[];
  /** For each new step that is still there, a point in the level that got a height with it. */
  readonly raised: readonly Raised[];
  /** What isn't there any more, even if something else has its id now: what was removed, or everything when the plan was replaced. */
  readonly gone: readonly string[];
  /** About the floor itself. Both when another one has its id now. */
  readonly isNew: boolean;
  readonly isGone: boolean;
}

/** What several commands have created and removed in the end, on each floor. */
function changesIn(before: Home, commands: readonly { readonly name: string }[], results: readonly CommandResult[]): FloorChange[] {
  const floors = new Map<string, { created: Set<string>; removed: Set<string>; raised: Map<string, Point>; isReplaced: boolean; isNew: boolean; isGone: boolean }>();
  for (const [index, result] of results.entries()) {
    if (result.floor === undefined) continue;
    const change = floors.get(result.floor) ?? { created: new Set(), removed: new Set(), raised: new Map(), isReplaced: false, isNew: false, isGone: false };
    for (const id of result.removed) {
      change.raised.delete(id);
      if (!change.created.delete(id)) change.removed.add(id);
    }
    for (const id of result.created) {
      change.created.add(id);
      if (result.level) change.raised.set(id, result.level);
    }
    if (capabilityOf(commands[index]?.name ?? "") === "replace") change.isReplaced = true;
    // One that the same commands added is as if it had never been there.
    if (result.floorRemoved && !change.isNew) change.isGone = true;
    if (result.floorCreated) change.isNew = true;
    else if (result.floorRemoved) change.isNew = false;
    floors.set(result.floor, change);
  }
  return [...floors].map(([floor, { created, removed, raised, isReplaced, isNew, isGone }]) => {
    const was = findFloor(before, floor);
    return { floor, created: [...created], removed: [...removed], raised: [...raised].map(([step, { x, y }]) => ({ step, x, y })), gone: (isReplaced || isGone) && was ? idsOf(was.plan) : [...removed], isNew, isGone };
  });
}

/** Only the floors that are different in the end, from the lowest. */
const toldOf = (before: Home, after: Home, changed: readonly FloorChange[]) =>
  floorsChanged(before, after).map((floor) => {
    const { created = [], removed = [], raised = [], isNew, isGone } = changed.find((change) => change.floor === floor) ?? {};
    return { floor, created: [...created], removed: [...removed], ...(raised.length > 0 && { raised: [...raised] }), ...(isNew && { isNew }), ...(isGone && { isGone }) };
  });

/** What wasn't so before the change. */
const warningsIn = (before: Home, after: Home, changed: readonly FloorChange[]) =>
  after.floors.flatMap((now) => {
    const { gone, isNew } = changed.find(({ floor }) => floor === now.id) ?? {};
    const was = isNew ? undefined : findFloor(before, now.id);
    const coverings = was ? newCoverings(was.plan, now.plan, gone) : coveringsIn(now.plan);
    return [...coverings, ...newTooTall(was, now, gone)].map((found) => ({ floor: now.id, ...found }));
  });
