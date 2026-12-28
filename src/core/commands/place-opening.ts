import { z } from "zod";
import { withOpenings } from "../plan/computed";
import { type Opening, type Plan, USUAL_SIZES, freeId, usualWidth } from "../plan/model";
import { edgesOf, freeSpaces } from "../plan/openings";
import { type Refusal, MAY_BE_COVERED, aboveFloor, alongWall, defineCommand, doorType, hinges, id, idInUse, openingKind, openingSize, opensTo, unknownElement } from "./command";

export const placeOpening = defineCommand({
  name: "place-opening",
  title: "Place opening",
  description:
    "Adds a door, a window or a plain opening to a wall. at is the distance in millimetres from the start of the wall to " +
    "the middle of the opening. It has to fit exactly there: describe-plan lists the free space on each wall, and nothing " +
    "is pushed aside. By default a door is single, 900 wide and 2100 high (1400 wide when double), a window is 1200 by 1200, " +
    "900 above the floor, and a plain opening is 900 by 2100. type, hinges and opensTo are for doors only. hinges names an " +
    "end of the wall, by default the nearest neighbour's. opensTo is a side of the wall, facing its end, by default right. " +
    "aboveFloor is for windows only. A locked wall accepts openings. newOpening chooses the new id." +
    MAY_BE_COVERED,
  capability: "edit",
  input: z.strictObject({
    wall: id,
    at: alongWall,
    kind: openingKind,
    width: openingSize.optional(),
    height: openingSize.optional(),
    aboveFloor: aboveFloor.optional(),
    type: doorType.optional(),
    hinges: hinges.optional(),
    opensTo: opensTo.optional(),
    newOpening: id.optional(),
  }),
  run(plan, { wall, at, kind, newOpening = freeId(plan, "o"), ...given }) {
    if (!plan.walls.has(wall)) return unknownElement("wall", wall);
    if (plan.openings.has(newOpening)) return idInUse(newOpening);
    const wrong = wrongFor(kind, given);
    if (wrong) return wrong;
    const type = given.type ?? "single";
    const width = given.width ?? (kind === "door" ? usualWidth(type) : USUAL_SIZES[kind].width);
    const base = { id: newOpening, wall, at, width, height: given.height ?? USUAL_SIZES[kind].height };
    let opening: Opening;
    if (kind === "door") {
      opening = { ...base, kind, type, hinges: given.hinges ?? nearestNeighbour(plan, base), opensTo: given.opensTo ?? "right" };
    } else if (kind === "window") {
      opening = { ...base, kind, aboveFloor: given.aboveFloor ?? USUAL_SIZES.window.aboveFloor };
    } else {
      opening = { ...base, kind };
    }
    return { plan: withOpenings(plan, new Map(plan.openings).set(newOpening, opening)) };
  },
});

function nearestNeighbour(plan: Plan, opening: Pick<Opening, "wall" | "at" | "width">): "start" | "end" {
  const { from, to } = edgesOf(opening);
  const space = freeSpaces(plan, opening.wall).find((free) => opening.at >= free.from && opening.at <= free.to);
  return space && space.to - to < from - space.from ? "end" : "start";
}

type OwnFields = Partial<Record<"aboveFloor" | "type" | "hinges" | "opensTo", unknown>>;

/** Refuses what only another kind of opening has. */
export function wrongFor(kind: Opening["kind"], given: OwnFields): { readonly refusal: Refusal } | undefined {
  const issues = (["aboveFloor", "type", "hinges", "opensTo"] as const)
    .filter((field) => given[field] !== undefined && kind !== (field === "aboveFloor" ? "window" : "door"))
    .map((field) => `${field}: only for a ${field === "aboveFloor" ? "window" : "door"}`);
  if (issues.length === 0) return undefined;
  return { refusal: { code: "invalid-input", message: `A ${kind === "plain" ? "plain opening" : kind} has no such setting.`, issues } };
}
