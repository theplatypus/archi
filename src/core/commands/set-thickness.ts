import { z } from "zod";
import { LIMITS } from "../plan/model";
import { MOVES_ASIDE, defineCommand, id, unknownElement } from "./command";

export const setThickness = defineCommand({
  name: "set-thickness",
  title: "Set thickness",
  description:
    "Changes the thickness of a wall, in millimetres. The inside face of an outline wall stays in place, and so do the " +
    "inside sizes of its room. For any other wall, the middle stays in place." +
    MOVES_ASIDE,
  capability: "edit",
  moves: true,
  input: z.strictObject({ wall: id, thickness: z.number().min(LIMITS.thickness.min).max(LIMITS.thickness.max) }),
  run(plan, { wall: wallId, thickness }) {
    const wall = plan.walls.get(wallId);
    if (!wall) return unknownElement("wall", wallId);
    return { plan: { ...plan, walls: new Map(plan.walls).set(wallId, { ...wall, thickness }) } };
  },
});
