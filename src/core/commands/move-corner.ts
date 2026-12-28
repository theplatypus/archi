import { z } from "zod";
import { directionOf, distanceAlong, endsOf, wallOf } from "../plan/model";
import { add, scale } from "../plan/vector";
import { MOVES_ASIDE, defineCommand, id, position, unknownElement } from "./command";

export const moveCorner = defineCommand({
  name: "move-corner",
  title: "Move corner",
  description:
    "Moves a corner to a position in millimetres, x to the right and y downwards. The walls that meet there turn and " +
    "change length, and their other ends stay in place. A corner attached along a wall slides along that wall, to the " +
    "point nearest to the position." +
    MOVES_ASIDE,
  capability: "edit",
  moves: true,
  input: z.strictObject({ corner: id, x: position, y: position }),
  run(plan, { corner: cornerId, x, y }) {
    const corner = plan.corners.get(cornerId);
    if (!corner) return unknownElement("corner", cornerId);
    let to = { x, y };
    if (corner.attachedTo !== undefined) {
      const host = wallOf(plan, corner.attachedTo);
      to = add(endsOf(plan, host)[0], scale(directionOf(plan, host), distanceAlong(plan, host, to)));
    }
    return {
      plan: { ...plan, corners: new Map(plan.corners).set(cornerId, { ...corner, ...to }) },
      placed: new Set([cornerId]),
    };
  },
});
