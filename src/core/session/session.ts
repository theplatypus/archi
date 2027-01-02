// The open home and its history: the only way to change it, whoever asks. See contracts/session.md.
import type { Refusal } from "../commands/command";
import { type Call, type CommandResult, capabilityOf, runCommand, titleOf } from "../commands/registry";
import { type Home, floorOf, homeOf, sameHome } from "../home/home";
import type { Plan } from "../plan/model";
import { type Agent, type History, type Origin, emptyHistory, record, redo, undo } from "./history";

export interface Transaction {
  readonly commands: readonly Call[];
  readonly origin: Origin;
  /** Short description for the history. The title of the first command by default. */
  readonly label?: string;
  /** The session and revision the caller was looking at. An agent needs both to change the plan. */
  readonly sessionId?: string;
  readonly baseRevision?: number;
  /** Gives the full result and changes nothing. */
  readonly dryRun?: boolean;
}

export type Answer =
  | {
      readonly status: "accepted";
      readonly home: Home;
      readonly revision: number;
      /** One result per command, in order. */
      readonly results: readonly CommandResult[];
    }
  | { readonly status: "refused"; readonly command: number; readonly refusal: Refusal }
  | { readonly status: "outdated"; readonly sessionId: string; readonly revision: number };

export interface UndoRequest {
  readonly origin: Agent;
  readonly sessionId: string;
  readonly baseRevision: number;
}

export type UndoAnswer =
  | { readonly status: "undone"; readonly label: string; readonly revision: number }
  /** There is nothing to undo, or the latest step is by someone else. */
  | { readonly status: "not-yours" }
  | Extract<Answer, { status: "outdated" }>;

/** What a gesture needs: the plan of one floor, and a way to change it. Each command is about that floor. */
export interface FloorSession {
  /** As it is now. */
  readonly plan: Plan;
  readonly run: (transaction: Transaction) => Exclude<Answer, { status: "accepted" }> | (Extract<Answer, { status: "accepted" }> & { readonly plan: Plan });
}

let opened = 0;

export class Session {
  readonly id: string;
  #home: Home;
  #revision = 0;
  #history: History = emptyHistory;
  readonly #listeners = new Set<() => void>();

  constructor(home: Home = homeOf()) {
    this.id = `${Date.now().toString(36)}-${++opened}`;
    this.#home = home;
  }

  get home(): Home {
    return this.#home;
  }

  /** Keeps nothing of its own, so it is never outdated. Not for commands about the floors themselves. */
  on(floor: string): FloorSession {
    const planIn = (home: Home) => floorOf(home, floor).plan;
    const current = () => planIn(this.#home);
    return {
      get plan() {
        return current();
      },
      run: (transaction) => {
        const commands = transaction.commands.map(({ name, input }) => ({ name, input: { ...(input as object | undefined), floor } }));
        const answer = this.run({ ...transaction, commands });
        return answer.status === "accepted" ? { ...answer, plan: planIn(answer.home) } : answer;
      },
    };
  }

  get revision(): number {
    return this.#revision;
  }

  get history(): History {
    return this.#history;
  }

  run(transaction: Transaction): Answer {
    if (this.#isOutdated(transaction)) return this.#outdated();
    let home = this.#home;
    const results: CommandResult[] = [];
    for (const [index, command] of transaction.commands.entries()) {
      const ran = runCommand(home, command);
      if ("refusal" in ran) return { status: "refused", command: index, refusal: ran.refusal };
      home = ran.home;
      results.push(ran.result);
    }
    if (sameHome(home, this.#home)) home = this.#home;
    else if (!transaction.dryRun) {
      const label = transaction.label ?? titleOf(transaction.commands[0]?.name ?? "");
      this.#change(home, record(this.#history, { before: this.#home, after: home, label, origin: transaction.origin }));
    }
    return { status: "accepted", home, revision: this.#revision, results };
  }

  /** Reverses the latest step, whoever made it. Returns false when there is none. */
  undo(): boolean {
    return this.#travel(undo(this.#history));
  }

  /** Reverses the latest step for an agent, only if that agent made it. */
  undoOwn({ origin, sessionId, baseRevision }: UndoRequest): UndoAnswer {
    if (sessionId !== this.id || baseRevision !== this.#revision) return this.#outdated();
    const step = this.#history.done.at(-1);
    if (step?.origin.kind !== "agent" || step.origin.name !== origin.name) return { status: "not-yours" };
    this.undo();
    return { status: "undone", label: step.label, revision: this.#revision };
  }

  redo(): boolean {
    return this.#travel(redo(this.#history));
  }

  /** Calls back after every change. Returns a function that stops it. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #isOutdated({ commands, origin, sessionId, baseRevision }: Transaction): boolean {
    const mustKnow = origin.kind === "agent" && commands.some(({ name }) => capabilityOf(name) !== "read");
    const same = <T>(given: T | undefined, current: T) => (given === undefined ? !mustKnow : given === current);
    return !same(sessionId, this.id) || !same(baseRevision, this.#revision);
  }

  #outdated(): Extract<Answer, { status: "outdated" }> {
    return { status: "outdated", sessionId: this.id, revision: this.#revision };
  }

  #travel(to: { history: History; home: Home } | undefined): boolean {
    if (to) this.#change(to.home, to.history);
    return to !== undefined;
  }

  #change(home: Home, history: History): void {
    this.#home = home;
    this.#history = history;
    this.#revision += 1;
    for (const listener of this.#listeners) listener();
  }
}
