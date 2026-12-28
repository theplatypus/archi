import { z } from "zod";
import { type Corner, cornerOf, directionOf, isFree, otherEnd, wallsAt } from "../plan/model";
import { add, scale } from "../plan/vector";
import { MOVES_ASIDE, defineCommand, id, impossible, unknownElement } from "./command";

export const attachEnd = defineCommand({
  name: "attach-end",
  title: "Attach end",
  description:
    "Joins the free end of a wall to an existing corner, or to a place along another wall at a distance in " +
    "millimetres from its start. The other end stays in place. A free end is a corner with a single wall that isn't " +
    "attached to anything. Joining a corner removes the free one." +
    MOVES_ASIDE,
  capability: "edit",
  moves: true,
  input: z.strictObject({
    corner: id,
    to: z.union([z.strictObject({ corner: id }), z.strictObject({ wall: id, distance: z.number().positive() })]),
  }),
  run(plan, { corner: cornerId, to }) {
    const corner = plan.corners.get(cornerId);
    if (!corner) return unknownElement("corner", cornerId);
    const [own] = wallsAt(plan, cornerId);
    if (!own || !isFree(plan, cornerId)) {
      const issues = [`${cornerId} is joined to something already`];
      return { refusal: { code: "invalid-input", message: `The corner ${cornerId} isn't a free end.`, issues } };
    }
    const corners = new Map(plan.corners);
    if ("wall" in to) {
      const host = plan.walls.get(to.wall);
      if (!host) return unknownElement("wall", to.wall);
      if (host.id === own.id) return impossible("overlap", own.id);
      const at = add(cornerOf(plan, host.start), scale(directionOf(plan, host), to.distance));
      const attached: Corner = { id: cornerId, ...at, attachedTo: host.id };
      return { plan: { ...plan, corners: corners.set(cornerId, attached) }, placed: new Set([cornerId]) };
    }
    const target = plan.corners.get(to.corner);
    if (!target) return unknownElement("corner", to.corner);
    if (target.id === cornerId || target.id === otherEnd(own, cornerId)) return impossible("too-short", own.id);
    // The wall would end on a corner that follows that same wall.
    if (target.attachedTo === own.id) return impossible("overlap", own.id);
    corners.delete(cornerId);
    const joined = own.start === cornerId ? { ...own, start: target.id } : { ...own, end: target.id };
    return { plan: { ...plan, corners, walls: new Map(plan.walls).set(own.id, joined) } };
  },
});
