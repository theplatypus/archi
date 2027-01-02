import { z } from "zod";
import type { Corner } from "../plan/model";
import { defineCommand, id, unknownElement } from "./command";

export const deleteWalls = defineCommand({
  name: "delete-walls",
  title: "Delete walls",
  description:
    "Deletes walls with their openings, and the corners that are left without a wall. Walls that were attached along a deleted one stay " +
    "where they are, with a free end, and so do steps. A room that loses a wall opens or becomes part of its neighbour.",
  capability: "delete",
  input: z.strictObject({ walls: z.array(id).min(1) }),
  run(plan, { walls: ids }) {
    const walls = new Map(plan.walls);
    for (const wallId of ids) {
      if (!plan.walls.has(wallId)) return unknownElement("wall", wallId);
      walls.delete(wallId);
    }
    const used = new Set([...walls.values()].flatMap(({ start, end }) => [start, end]));
    const corners = new Map<string, Corner>();
    for (const [name, corner] of plan.corners) {
      if (!used.has(name)) continue;
      const isAttached = corner.attachedTo === undefined || walls.has(corner.attachedTo);
      corners.set(name, isAttached ? corner : { id: name, x: corner.x, y: corner.y });
    }
    const openings = new Map([...plan.openings].filter(([, opening]) => walls.has(opening.wall)));
    return { plan: { ...plan, corners, walls, openings } };
  },
});
