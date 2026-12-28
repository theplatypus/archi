import { z } from "zod";
import { withOpenings } from "../plan/computed";
import { MAY_BE_COVERED, alongWall, defineCommand, id, onlyGiven, opensTo, unknownElement } from "./command";
import { wrongFor } from "./place-opening";

export const moveOpening = defineCommand({
  name: "move-opening",
  title: "Move opening",
  description:
    "Moves a door, a window or a plain opening along its wall, or to another wall, and keeps its sizes. at is the distance " +
    "in millimetres from the start of the wall to the middle of the opening. It has to fit exactly there, and nothing is " +
    "pushed aside. opensTo changes the side a door opens to, which helps when the new wall runs the other way." +
    MAY_BE_COVERED,
  capability: "edit",
  input: z.strictObject({ opening: id, at: alongWall, wall: id.optional(), opensTo: opensTo.optional() }),
  run(plan, { opening: openingId, at, wall, ...side }) {
    const opening = plan.openings.get(openingId);
    if (!opening) return unknownElement("opening", openingId);
    if (wall !== undefined && !plan.walls.has(wall)) return unknownElement("wall", wall);
    const wrong = wrongFor(opening.kind, side);
    if (wrong) return wrong;
    const moved = { ...opening, ...onlyGiven(side), at, wall: wall ?? opening.wall };
    return { plan: withOpenings(plan, new Map(plan.openings).set(openingId, moved)) };
  },
});
