// Steps to undo and redo, shared by everyone who changes the plan.
import type { Plan } from "../plan/model";

export type Agent = { readonly kind: "agent"; readonly name: string };
export type Origin = { readonly kind: "user" } | Agent;

export interface Step {
  readonly before: Plan;
  readonly after: Plan;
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

export function undo({ done, undone }: History): { history: History; plan: Plan } | undefined {
  const step = done.at(-1);
  return step && { history: { done: done.slice(0, -1), undone: [...undone, step] }, plan: step.before };
}

export function redo({ done, undone }: History): { history: History; plan: Plan } | undefined {
  const step = undone.at(-1);
  return step && { history: { done: [...done, step], undone: undone.slice(0, -1) }, plan: step.after };
}
