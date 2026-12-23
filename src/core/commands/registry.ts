// Everything that can be read or changed in a plan. The editor and, later, MCP use this same list.
import { z } from "zod";
import { type Plan, samePlan } from "../plan/model";
import { keepNames } from "../plan/names";
import { followWalls } from "../plan/openings";
import { lockBroken, problemIn, turnedOver } from "../plan/rules";
import { type Capability, type Command, type Refusal, impossible } from "./command";
import { addWall } from "./add-wall";
import { attachEnd } from "./attach-end";
import { deleteOpenings } from "./delete-openings";
import { deleteWalls } from "./delete-walls";
import { describePlan } from "./describe-plan";
import { moveCorner } from "./move-corner";
import { moveOpening } from "./move-opening";
import { moveWall } from "./move-wall";
import { nameRoom } from "./name-room";
import { placeOpening } from "./place-opening";
import { setLocked } from "./set-locked";
import { setOpening } from "./set-opening";
import { setSize } from "./set-size";
import { setThickness } from "./set-thickness";
import { settle } from "./settle";
import { splitWall } from "./split-wall";
import { startPlan } from "./start-plan";

const COMMANDS = [
  describePlan,
  startPlan,
  addWall,
  moveWall,
  moveCorner,
  attachEnd,
  setSize,
  splitWall,
  setThickness,
  setLocked,
  deleteWalls,
  placeOpening,
  moveOpening,
  setOpening,
  deleteOpenings,
  nameRoom,
] as const;

type Known = (typeof COMMANDS)[number];
export type CommandName = Known["name"];
export type InputOf<Name extends CommandName> = z.infer<Extract<Known, { name: Name }>["input"]>;

/** A command as it arrives, from the editor or from an agent. Nothing about it is trusted yet. */
export interface Call {
  readonly name: string;
  readonly input?: unknown;
}

/** Writes a call with its name and inputs checked by the compiler. */
export const call = <Name extends CommandName>(name: Name, input: InputOf<Name>): Call => ({ name, input });

const byName = new Map<string, Command<string, unknown>>(
  COMMANDS.map((command) => [command.name, command as unknown as Command<string, unknown>]),
);

export interface CommandInfo {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly capability: Capability;
  readonly inputSchema: object;
}

export const listCommands = (): CommandInfo[] =>
  [...byName.values()].map(({ name, title, description, capability, input }) => ({
    name,
    title,
    description,
    capability,
    inputSchema: z.toJSONSchema(input),
  }));

export const capabilityOf = (name: string): Capability | undefined => byName.get(name)?.capability;
export const titleOf = (name: string): string => byName.get(name)?.title ?? name;

export interface CommandResult {
  readonly created: readonly string[];
  readonly removed: readonly string[];
  /** Answer of a command that reads. */
  readonly data?: unknown;
}

export type Ran = { readonly plan: Plan; readonly result: CommandResult } | { readonly refusal: Refusal };

export function runCommand(before: Plan, { name, input = {} }: Call): Ran {
  const command = byName.get(name);
  if (!command) return { refusal: { code: "unknown-command", message: `There is no command called ${name}.` } };
  const parsed = command.input.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => [issue.path.join("."), issue.message].filter(Boolean).join(": "));
    return { refusal: { code: "invalid-input", message: `Invalid inputs for ${name}.`, issues } };
  }
  const outcome = command.run(before, parsed.data);
  if ("refusal" in outcome) return outcome;
  const after = followWalls(before, settle(before, outcome.plan, outcome.placed));
  if (after === before || samePlan(before, after)) {
    return { plan: before, result: { created: [], removed: [], ...(outcome.data === undefined ? {} : { data: outcome.data }) } };
  }
  const problem =
    (command.capability === "replace" ? undefined : lockBroken(before, after)) ??
    problemIn(after) ??
    (command.moves ? turnedOver(before, after) : undefined);
  if (problem) return impossible(problem.reason, problem.wall, problem.opening);
  return { plan: keepNames(before, after), result: changes(before, after) };
}

function changes(before: Plan, after: Plan): CommandResult {
  const onlyIn = (a: Plan, b: Plan) =>
    (["corners", "walls", "openings"] as const).flatMap((list) => [...a[list].keys()].filter((id) => !b[list].has(id)));
  return { created: onlyIn(after, before), removed: onlyIn(before, after) };
}
