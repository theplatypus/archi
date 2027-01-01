import { z } from "zod";
import { withOpenings } from "../plan/computed";
import type { Opening, Plan, Side } from "../plan/model";
import { insideAt } from "../plan/openings";
import { MAY_BE_COVERED, alongWall, defineCommand, id, onlyGiven, opensTo, unknownElement } from "./command";
import { wrongFor } from "./place-opening";

export const moveOpening = defineCommand({
  name: "move-opening",
  title: "Move opening",
  description:
    "Moves a door, a window or a plain opening along its wall, or to another wall, and keeps its sizes. at is the distance " +
    "in millimetres from the start of the wall to the middle of the opening. It has to fit exactly there, and nothing is " +
    "pushed aside. opensTo changes the side a door or a window opens to. Without it, a door keeps the same side of its wall, " +
    "left or right, which may be the other way in the home when the new wall runs the other way. A window that goes to " +
    "another wall keeps opening into the room, or out of it, and opens to the right when there is a room on both sides or " +
    "on neither." +
    MAY_BE_COVERED,
  capability: "edit",
  input: z.strictObject({ opening: id, at: alongWall, wall: id.optional(), opensTo: opensTo.optional() }),
  run(plan, { opening: openingId, at, wall, ...side }) {
    const opening = plan.openings.get(openingId);
    if (!opening) return unknownElement("opening", openingId);
    if (wall !== undefined && !plan.walls.has(wall)) return unknownElement("wall", wall);
    const wrong = wrongFor(opening.kind, side);
    if (wrong) return wrong;
    const place = { at, wall: wall ?? opening.wall };
    const moved = { ...opening, ...place, ...sideAfter(plan, opening, place), ...onlyGiven(side) };
    return { plan: withOpenings(plan, new Map(plan.openings).set(openingId, moved)) };
  },
});

/** FR-009. A window keeps opening into the room, or out of it. */
function sideAfter(plan: Plan, opening: Opening, place: Pick<Opening, "wall" | "at">): { readonly opensTo?: Side } {
  if (opening.kind !== "window" || place.wall === opening.wall) return {};
  const [was, is] = [insideAt(plan, opening), insideAt(plan, place)];
  const openedOut = was !== undefined && opening.opensTo !== was;
  if (is === undefined || !openedOut) return { opensTo: is ?? "right" };
  return { opensTo: is === "left" ? "right" : "left" };
}
