// What a command is. See contracts/commands.md.
import { z } from "zod";
import { type DoorType, ID_PATTERN, LIMITS, type Opening, type Plan } from "../plan/model";
import { type Problem, REASONS } from "../plan/rules";

export type Capability = "read" | "edit" | "lock" | "delete" | "replace";

export type Refusal =
  | { readonly code: "unknown-command"; readonly message: string }
  | { readonly code: "invalid-input"; readonly message: string; readonly issues: readonly string[] }
  | { readonly code: "unknown-element"; readonly message: string; readonly id: string }
  | ({ readonly code: "impossible"; readonly message: string } & Problem);

export type Outcome =
  | {
      readonly plan: Plan;
      /** Corners that the command placed itself. Attached ones among them don't follow their wall again. */
      readonly placed?: ReadonlySet<string>;
      /** Answer of a command that reads. */
      readonly data?: unknown;
    }
  | { readonly refusal: Refusal };

export interface Command<Name extends string = string, Input = never> {
  readonly name: Name;
  readonly title: string;
  readonly description: string;
  readonly capability: Capability;
  readonly input: z.ZodType<Input>;
  /** Set when the command moves walls, so that a room can't be turned inside out. */
  readonly moves?: boolean;
  /** Never changes the plan it is given. */
  readonly run: (plan: Plan, input: Input) => Outcome;
}

export const defineCommand = <const Name extends string, Input>(command: Command<Name, Input>) => command;

export const id = z.string().regex(ID_PATTERN);
export const position = z.number().min(-LIMITS.position.max).max(LIMITS.position.max);

export const alongWall = z.number().min(0).max(LIMITS.position.max);
export const openingKind = z.enum(["door", "window", "plain"] satisfies Opening["kind"][]);
export const openingSize = z.number().min(LIMITS.opening.min).max(LIMITS.opening.max);
export const aboveFloor = z.number().min(LIMITS.aboveFloor.min).max(LIMITS.aboveFloor.max);
export const doorType = z.enum(["single", "double", "sliding"] satisfies DoorType[]);
export const hinges = z.enum(["start", "end"]);
export const opensTo = z.enum(["left", "right"]);

/** Leaves out what is there but undefined, so that it can't erase a value. */
export const onlyGiven = <T extends object>(fields: T): { [K in keyof T]: Exclude<T[K], undefined> } =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as { [K in keyof T]: Exclude<T[K], undefined> };

export const idInUse = (name: string): { readonly refusal: Refusal } => ({
  refusal: { code: "invalid-input", message: `The id ${name} is already in use.`, issues: [`${name} is already in use`] },
});

export const impossible = (reason: Problem["reason"], wall: string, opening?: string): { readonly refusal: Refusal } => ({
  refusal: { code: "impossible", message: `${REASONS[reason]}.`, reason, wall, ...(opening === undefined ? {} : { opening }) },
});

export const unknownElement = (kind: "wall" | "corner" | "opening", name: string): { readonly refusal: Refusal } => ({
  refusal: { code: "unknown-element", message: `The plan has no ${kind} ${name}.`, id: name },
});
