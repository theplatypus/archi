// Steps to undo and redo, shared by everyone who changes the home.
import type { Home } from "../home/home";

export type Agent = { readonly kind: "agent"; readonly name: string };
export type Origin = { readonly kind: "user" } | Agent;

export interface Step {
  readonly before: Home;
  readonly after: Home;
  readonly label: string;
  readonly origin: Origin;
}

export interface History {
  readonly done: readonly Step[];
  /** The next step to redo comes last. */
  readonly undone: readonly Step[];
}

export const emptyHistory: History = { done: [], undone: [] };

export const record = (history: History, step: Step): History => ({ done: [...history.done, step], undone: [] });

export function undo({ done, undone }: History): { history: History; home: Home } | undefined {
  const step = done.at(-1);
  return step && { history: { done: done.slice(0, -1), undone: [...undone, step] }, home: step.before };
}

export function redo({ done, undone }: History): { history: History; home: Home } | undefined {
  const step = undone.at(-1);
  return step && { history: { done: [...done, step], undone: undone.slice(0, -1) }, home: step.after };
}
