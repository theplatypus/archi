// What a command is. See contracts/commands.md.
import { z } from "zod";
import { FLOOR_LIMITS, type Home } from "../home/home";
import { type PieceKind, pieceKinds } from "../plan/kinds";
import { type DoorType, ID_PATTERN, LIMITS, type Opening, type Plan, type WindowType, cornerOf, directionOf, reach } from "../plan/model";
import { angleFacing, calledPiece, normalAngle, roundPlace } from "../plan/pieces";
import { type Problem, REASONS } from "../plan/rules";
import { type Point, add, rightOf, scale } from "../plan/vector";

export type Capability = "read" | "edit" | "lock" | "delete" | "replace";

export type Refusal =
  | { readonly code: "unknown-command"; readonly message: string }
  | { readonly code: "invalid-input"; readonly message: string; readonly issues: readonly string[] }
  | { readonly code: "unknown-element"; readonly message: string; readonly id: string; readonly floor?: string }
  | ({ readonly code: "impossible"; readonly message: string; readonly floor?: string } & Problem);

export type Outcome =
  | {
      readonly plan: Plan;
      /** Corners that the command placed itself. Attached ones among them don't follow their wall again. */
      readonly placed?: ReadonlySet<string>;
      /** Answer of a command that reads. */
      readonly data?: unknown;
    }
  | { readonly refusal: Refusal };

interface Described<Name extends string, Input> {
  readonly name: Name;
  readonly title: string;
  readonly description: string;
  readonly capability: Capability;
  readonly input: z.ZodType<Input>;
}

/** About the plan of one floor. The registry adds which one to its inputs, so the command knows of no other. */
export interface Command<Name extends string = string, Input = never> extends Described<Name, Input> {
  /** Set when the command moves walls, so that a room can't be turned inside out. */
  readonly moves?: boolean;
  /** Never changes the plan it is given. */
  readonly run: (plan: Plan, input: Input) => Outcome;
}

export type HomeOutcome = { readonly home: Home; /** The floor that it was about. */ readonly floor?: string; readonly data?: unknown } | { readonly refusal: Refusal };

/** About the floors themselves, or all of them. */
export interface HomeCommand<Name extends string = string, Input = never> extends Described<Name, Input> {
  /** Never changes the home it is given. */
  readonly runOnHome: (home: Home, input: Input) => HomeOutcome;
}

export const defineHomeCommand = <const Name extends string, Input>(command: HomeCommand<Name, Input>) => command;

export const defineCommand = <const Name extends string, Input>(command: Command<Name, Input>) => command;

/** Ends the description of the commands that can bring a wall to a piece. */
export const MOVES_ASIDE = " Pieces of furniture that a wall reaches are moved aside, and this is refused when one has no space.";
/** Ends the description of the commands that change an opening. */
export const MAY_BE_COVERED = " A piece of furniture may then cover the opening, which is only a warning.";
/** Ends the description of the commands that change a piece. */
export const MAY_COVER = " The piece may then cover an opening, which is only a warning.";

export const id = z.string().regex(ID_PATTERN);
export const position = z.number().min(-LIMITS.position.max).max(LIMITS.position.max);

export const alongWall = z.number().min(0).max(LIMITS.position.max);
export const openingKind = z.enum(["door", "window", "plain"] satisfies Opening["kind"][]);
export const openingSize = z.number().min(LIMITS.opening.min).max(LIMITS.opening.max);
export const aboveFloor = z.number().min(LIMITS.aboveFloor.min).max(LIMITS.aboveFloor.max);
export const doorType = z.enum(["single", "double", "sliding"] satisfies DoorType[]);
/** Doors have some of them only. */
export const windowType = z.enum([...doorType.options, "tilting", "fixed"] satisfies WindowType[]);
export const hinges = z.enum(["start", "end"]);
export const opensTo = z.enum(["left", "right"]);

export const pieceKind = z.enum(pieceKinds as [PieceKind, ...PieceKind[]]);
export const pieceSize = z.number().min(LIMITS.piece.min).max(LIMITS.piece.max);
export const pieceHeight = z.number().min(LIMITS.pieceHeight.min).max(LIMITS.pieceHeight.max);
export const pieceName = z.string().trim().max(LIMITS.pieceName.max);
export const floorName = z.string().trim().max(FLOOR_LIMITS.name.max);
export const ceiling = z.number().min(FLOOR_LIMITS.ceiling.min).max(FLOOR_LIMITS.ceiling.max);
export const thickness = z.number().min(FLOOR_LIMITS.thickness.min).max(FLOOR_LIMITS.thickness.max);
/** Where a piece goes: its middle, or its back against a side of a wall. */
export const piecePlace = z.union([
  z.strictObject({ x: position, y: position, angle: z.number().optional() }),
  z.strictObject({ wall: id, side: z.enum(["left", "right"]), at: alongWall }),
]);

/** The middle and the angle that a place gives a piece. Only a way to say where: the piece isn't attached to the wall. */
export function placeOf(
  plan: Plan,
  place: z.infer<typeof piecePlace>,
  { depth, angle }: { readonly depth: number; readonly angle: number },
): (Point & { readonly angle: number }) | { readonly refusal: Refusal } {
  if (!("wall" in place)) return { ...roundPlace(place), angle: normalAngle(place.angle ?? angle) };
  const wall = plan.walls.get(place.wall);
  if (!wall) return unknownElement("wall", place.wall);
  const direction = directionOf(plan, wall);
  const front = place.side === "right" ? rightOf(direction) : scale(rightOf(direction), -1);
  const face = add(cornerOf(plan, wall.start), scale(direction, place.at));
  return { ...roundPlace(add(face, scale(front, reach(wall)[place.side] + depth / 2))), angle: angleFacing(front) };
}

/** Leaves out what is there but undefined, so that it can't erase a value. */
export const onlyGiven = <T extends object>(fields: T): { [K in keyof T]: Exclude<T[K], undefined> } =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as { [K in keyof T]: Exclude<T[K], undefined> };

export const idInUse = (name: string): { readonly refusal: Refusal } => ({
  refusal: { code: "invalid-input", message: `The id ${name} is already in use.`, issues: [`${name} is already in use`] },
});

export const impossible = (reason: Problem["reason"], wall: string, opening?: string): { readonly refusal: Refusal } =>
  refused({ reason, wall, ...(opening === undefined ? {} : { opening }) });

/** About the floors of the home. Without outside walls, says on which floor. */
export function impossibleFor(reason: "last-floor" | "no-outside-walls" | "too-many-floors", floor?: string, called?: string): { readonly refusal: Refusal } {
  const message = called === undefined ? REASONS[reason] : `${called} has no closed room, so there are no outside walls to copy`;
  return { refusal: { code: "impossible", message: `${message}.`, reason, ...(floor === undefined ? {} : { floor }) } };
}

const refused = (problem: Problem, message: string = REASONS[problem.reason]): { readonly refusal: Refusal } => ({
  refusal: { code: "impossible", message: `${message}.`, ...problem },
});

/** The same, for a problem found in a plan. Calls a piece by its name. */
export function refusedFor(problem: Problem, plan: Plan): { readonly refusal: Refusal } {
  const piece = plan.pieces.get(problem.piece ?? "");
  return piece ? refused(problem, `No space for ${calledPiece(piece)}`) : refused(problem);
}

export const unknownElement = (kind: "wall" | "corner" | "opening" | "piece", name: string): { readonly refusal: Refusal } => ({
  refusal: { code: "unknown-element", message: `The plan has no ${kind} ${name}.`, id: name },
});

export const unknownFloor = (name: string): { readonly refusal: Refusal } => ({
  refusal: { code: "unknown-element", message: `The home has no floor ${name}.`, id: name },
});
