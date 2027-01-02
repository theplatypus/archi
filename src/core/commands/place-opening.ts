import { z } from "zod";
import { withOpenings } from "../plan/computed";
import { type Door, type Opening, type Plan, USUAL_SIZES, type WindowType, freeId, usualWidth } from "../plan/model";
import { edgesOf, freeSpaces, insideAt } from "../plan/openings";
import { besideOpening } from "../plan/standing";
import { type Refusal, MAY_BE_COVERED, aboveFloor, alongWall, defineCommand, doorType, hinges, id, idInUse, openingKind, openingSize, opensTo, unknownElement, windowType } from "./command";

export const placeOpening = defineCommand({
  name: "place-opening",
  title: "Place opening",
  description:
    "Adds a door, a window or a plain opening to a wall. at is the distance in millimetres from the start of the wall to " +
    "the middle of the opening. It has to fit exactly there: describe-plan lists the free space on each wall, and nothing " +
    "is pushed aside. By default a door is single, 900 wide and 2100 high (1400 wide when double), a window is 1200 by 1200, " +
    "900 above the floor, and a plain opening is 900 by 2100. Doors and plain openings start at the floor. aboveFloor gives the lower edge another height, from the highest level beside the opening. A French window is a window with aboveFloor 0. type, hinges " +
    "and opensTo are for doors and windows. A door is single, double or sliding. A window is one of these too, by default " +
    "double, or it is tilting or fixed. hinges names an end of the wall, by default the nearest neighbour's, and a sliding " +
    "door or window slides towards it. opensTo is a side of the wall, facing its end. By default it is right for a door, " +
    "and a window opens into the room, or to the right when there is a room on both sides or on neither. alsoTilts is for " +
    "windows only, for a single or double one that also tilts. A locked wall accepts openings. " +
    "newOpening chooses the new id." +
    MAY_BE_COVERED,
  capability: "edit",
  input: z.strictObject({
    wall: id,
    at: alongWall,
    kind: openingKind,
    width: openingSize.optional(),
    height: openingSize.optional(),
    aboveFloor: aboveFloor.optional(),
    type: windowType.optional(),
    hinges: hinges.optional(),
    opensTo: opensTo.optional(),
    alsoTilts: z.boolean().optional(),
    newOpening: id.optional(),
  }),
  run(plan, { wall, at, kind, newOpening = freeId(plan, "o"), ...given }) {
    if (!plan.walls.has(wall)) return unknownElement("wall", wall);
    if (plan.openings.has(newOpening)) return idInUse(newOpening);
    const wrong = wrongFor(kind, given);
    if (wrong) return wrong;
    const doorsType = isDoorType(given.type) ? given.type : "single";
    const width = given.width ?? (kind === "door" ? usualWidth(doorsType) : USUAL_SIZES[kind].width);
    const base = { id: newOpening, wall, at, width, height: given.height ?? USUAL_SIZES[kind].height, bottom: 0 };
    const bottom = besideOpening(plan, base).height + (given.aboveFloor ?? USUAL_SIZES[kind].bottom);
    let opening: Opening;
    if (kind === "door") {
      opening = { ...base, kind, type: doorsType, hinges: given.hinges ?? nearestNeighbour(plan, base), opensTo: given.opensTo ?? "right" };
    } else if (kind === "window") {
      opening = {
        ...base,
        kind,
        type: given.type ?? "double",
        hinges: given.hinges ?? nearestNeighbour(plan, base),
        opensTo: given.opensTo ?? insideAt(plan, base) ?? "right",
        alsoTilts: given.alsoTilts ?? false,
      };
    } else {
      opening = { ...base, kind };
    }
    return { plan: withOpenings(plan, new Map(plan.openings).set(newOpening, { ...opening, bottom })) };
  },
});

function nearestNeighbour(plan: Plan, opening: Pick<Opening, "wall" | "at" | "width">): "start" | "end" {
  const { from, to } = edgesOf(opening);
  const space = freeSpaces(plan, opening.wall).find((free) => opening.at >= free.from && opening.at <= free.to);
  return space && space.to - to < from - space.from ? "end" : "start";
}

export const isDoorType = (type: WindowType | undefined): type is Door["type"] => doorType.safeParse(type).success;

/** What only some kinds of openings have. */
const OWNERS = {
  type: ["door", "window"],
  hinges: ["door", "window"],
  opensTo: ["door", "window"],
  alsoTilts: ["window"],
} as const satisfies Record<string, readonly Opening["kind"][]>;

type OwnFields = Partial<Record<Exclude<keyof typeof OWNERS, "type">, unknown>> & { readonly type?: WindowType | undefined };

/** Refuses what only another kind of opening has. */
export function wrongFor(kind: Opening["kind"], given: OwnFields): { readonly refusal: Refusal } | undefined {
  const issues = (Object.keys(OWNERS) as (keyof typeof OWNERS)[])
    .filter((field) => given[field] !== undefined && !OWNERS[field].some((owner) => owner === kind))
    .map((field) => `${field}: only for a ${OWNERS[field].join(" or a ")}`);
  if (kind === "door" && given.type !== undefined && !isDoorType(given.type)) issues.push(`type: ${given.type} is only for a window`);
  if (issues.length === 0) return undefined;
  return { refusal: { code: "invalid-input", message: `A ${kind === "plain" ? "plain opening" : kind} has no such setting.`, issues } };
}
