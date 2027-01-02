// Everything that can be read or changed in a home. The editor and the tools for assistants use this same list.
import { z } from "zod";
import { type Home, findFloor, floorName, sameHome, withPlan } from "../home/home";
import { type Plan, samePlan } from "../plan/model";
import { keepLevels } from "../plan/keep-levels";
import { keepNames } from "../plan/names";
import { followWalls } from "../plan/openings";
import { followPieces } from "../plan/pieces";
import { lockBroken, turnedOver, wallProblem } from "../plan/rules";
import { followSteps, stepProblem } from "../plan/steps";
import type { Point } from "../plan/vector";
import { type Capability, type Command, type FloorGiven, type HomeCommand, type Refusal, id as idInput, refusedFor, unknownFloor } from "./command";
import { addFloor } from "./add-floor";
import { addStep } from "./add-step";
import { addWall } from "./add-wall";
import { attachEnd } from "./attach-end";
import { deleteFloor } from "./delete-floor";
import { deleteOpenings } from "./delete-openings";
import { deletePieces } from "./delete-pieces";
import { deleteSteps } from "./delete-steps";
import { deleteWalls } from "./delete-walls";
import { describePlan } from "./describe-plan";
import { moveCorner } from "./move-corner";
import { moveOpening } from "./move-opening";
import { movePiece } from "./move-piece";
import { moveStepLine } from "./move-step-line";
import { moveStepPoint } from "./move-step-point";
import { moveWall } from "./move-wall";
import { nameRoom } from "./name-room";
import { placeOpening } from "./place-opening";
import { placePiece } from "./place-piece";
import { setFloor } from "./set-floor";
import { setLevel } from "./set-level";
import { setLocked } from "./set-locked";
import { setOpening } from "./set-opening";
import { setPiece } from "./set-piece";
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
  placePiece,
  movePiece,
  setPiece,
  deletePieces,
  nameRoom,
  addStep,
  moveStepLine,
  moveStepPoint,
  deleteSteps,
  setLevel,
  addFloor,
  setFloor,
  deleteFloor,
] as const;

type Known = (typeof COMMANDS)[number];
export type CommandName = Known["name"];
type Input<Found extends Known> = z.infer<Found["input"]> & (Found extends { runOnHome: unknown } ? unknown : { readonly floor?: string });
/** With the floor that it is about, for a command about a plan. */
export type InputOf<Name extends CommandName> = Input<Extract<Known, { name: Name }>>;

/** A command as it arrives, from the editor or from an agent. Nothing about it is trusted yet. */
export interface Call {
  readonly name: string;
  readonly input?: unknown;
}

/** Writes a call with its name and inputs checked by the compiler. */
export const call = <Name extends CommandName>(name: Name, input: InputOf<Name>): Call => ({ name, input });

type AnyCommand = Command<string, unknown> | HomeCommand<string, unknown>;

const byName = new Map<string, AnyCommand>(COMMANDS.map((command) => [command.name, command as unknown as AnyCommand]));

export interface CommandInfo {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly capability: Capability;
  readonly inputSchema: object;
}

const FLOOR = "The id of the floor, from describe-plan. Needed when the home has several floors.";

const { $schema: _, ...floorInput } = z.toJSONSchema(idInput);

/** What a command takes, with the floor for those about a plan. */
function schemaOf(command: AnyCommand): object {
  const schema = z.toJSONSchema(command.input);
  if ("runOnHome" in command) return schema;
  return { ...schema, properties: { ...schema.properties, floor: { ...floorInput, description: FLOOR } } };
}

export const listCommands = (): CommandInfo[] =>
  [...byName.values()].map((command) => {
    const { name, title, description, capability } = command;
    return { name, title, description, capability, inputSchema: schemaOf(command) };
  });

export const capabilityOf = (name: string): Capability | undefined => byName.get(name)?.capability;
export const titleOf = (name: string): string => byName.get(name)?.title ?? name;

export interface CommandResult {
  /** The floor that the command was about. Missing when it only reads. */
  readonly floor?: string;
  /** On that floor. */
  readonly created: readonly string[];
  readonly removed: readonly string[];
  /** A point in the level that got a height with a new step. */
  readonly level?: Point;
  /** Set when the floor itself is new or gone. */
  readonly floorCreated?: true;
  readonly floorRemoved?: true;
  /** Answer of a command that reads. */
  readonly data?: unknown;
}

export type Ran = { readonly home: Home; readonly result: CommandResult } | { readonly refusal: Refusal };

export function runCommand(before: Home, { name, input = {} }: Call): Ran {
  const command = byName.get(name);
  if (!command) return { refusal: { code: "unknown-command", message: `There is no command called ${name}.` } };
  return "runOnHome" in command ? runOnHome(before, command, input) : runOnFloor(before, command, input);
}

function runOnHome(before: Home, command: HomeCommand<string, unknown>, input: unknown): Ran {
  const parsed = command.input.safeParse(input);
  if (!parsed.success) return wrongInput(command.name, parsed.error);
  const outcome = command.runOnHome(before, parsed.data);
  if ("refusal" in outcome) return outcome;
  const home = sameHome(before, outcome.home) ? before : outcome.home;
  const data = outcome.data === undefined ? {} : { data: outcome.data };
  const { floor } = outcome;
  if (floor === undefined) return { home, result: { created: [], removed: [], ...data } };
  const [was, now] = [findFloor(before, floor), findFloor(home, floor)];
  const { created, removed } = changes(was?.plan, now?.plan);
  return { home, result: { floor, created, removed, ...(was ? {} : { floorCreated: true }), ...(now ? {} : { floorRemoved: true }), ...data } };
}

function runOnFloor(before: Home, command: Command<string, unknown>, input: unknown): Ran {
  const isObject = typeof input === "object" && input !== null && !Array.isArray(input);
  const { floor: given, ...rest } = (isObject ? input : {}) as { readonly floor?: unknown };
  const parsed = command.input.safeParse(isObject ? rest : input);
  const wanted = idInput.optional().safeParse(given);
  if (!wanted.success) return wrongInput(command.name, wanted.error, "floor");
  if (!parsed.success) return wrongInput(command.name, parsed.error);
  const id = wanted.data ?? (before.floors.length === 1 ? before.ground : undefined);
  if (id === undefined) return whichFloor(before);
  const floor = findFloor(before, id);
  if (!floor) return unknownFloor(id);
  const ran = runOnPlan(floor.plan, command, parsed.data, floor);
  if (!("refusal" in ran)) return { home: withPlan(before, id, ran.plan), result: { floor: id, ...ran.result } };
  const { refusal } = ran;
  return { refusal: refusal.code === "impossible" || refusal.code === "unknown-element" ? { ...refusal, floor: id } : refusal };
}

/** Never guessed from what the user sees, because the same request would then do different things. */
function whichFloor(home: Home): { readonly refusal: Refusal } {
  const floors = home.floors.map(({ id }) => `${id} is ${floorName(home, id)}`).join(", ");
  return { refusal: { code: "invalid-input", message: `This home has several floors. Say which one: ${floors}.`, issues: ["floor: missing"] } };
}

function wrongInput(name: string, { issues }: z.ZodError, within?: string): { readonly refusal: Refusal } {
  const found = issues.map(({ path, message }) => [[...(within === undefined ? [] : [within]), ...path].join("."), message].filter(Boolean).join(": "));
  return { refusal: { code: "invalid-input", message: `Invalid inputs for ${name}.`, issues: found } };
}

type RanOnPlan = { readonly plan: Plan; readonly result: Pick<CommandResult, "created" | "removed" | "level" | "data"> } | { readonly refusal: Refusal };

function runOnPlan(before: Plan, command: Command<string, unknown>, input: unknown, floor: FloorGiven): RanOnPlan {
  const outcome = command.run(before, input, floor);
  if ("refusal" in outcome) return outcome;
  const after = followSteps(before, followWalls(before, settle(before, outcome.plan, outcome.placed)));
  if (after === before || samePlan(before, after)) {
    return { plan: before, result: { created: [], removed: [], ...(outcome.data === undefined ? {} : { data: outcome.data }) } };
  }
  const problem =
    (command.capability === "replace" ? undefined : lockBroken(before, after)) ??
    wallProblem(after) ??
    stepProblem(after) ??
    (command.moves ? turnedOver(before, after) : undefined);
  if (problem) return refusedFor(problem, after);
  // Deleting walls opens rooms, so what was in them may end up outside.
  const followed = followPieces(before, after, { opensRooms: command.capability === "delete" || command.capability === "replace" });
  if ("problem" in followed) return refusedFor(followed.problem, after);
  const plan = keepLevels(before, keepNames(before, followed.plan));
  return { plan, result: { ...changes(before, plan), ...(outcome.level === undefined ? {} : { level: outcome.level }) } };
}

/** Without a plan before or after, everything is new or gone. */
function changes(before: Plan | undefined, after: Plan | undefined): Pick<CommandResult, "created" | "removed"> {
  const onlyIn = (a: Plan | undefined, b: Plan | undefined) =>
    (["corners", "walls", "openings", "steps", "pieces"] as const).flatMap((list) => (a ? [...a[list].keys()].filter((id) => !b?.[list].has(id)) : []));
  return { created: onlyIn(after, before), removed: onlyIn(before, after) };
}
