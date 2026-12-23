import { z } from "zod";
import { type Plan, cornerOf, directionOf, distanceAlong, freeId } from "../plan/model";
import { add, scale } from "../plan/vector";
import { defineCommand, id, idInUse, unknownElement } from "./command";

export const splitWall = defineCommand({
  name: "split-wall",
  title: "Split wall",
  description:
    "Cuts a wall in two walls in line, at a distance in millimetres from its start. The first half keeps the id of the " +
    "wall, and the second half gets a new one. Walls attached along it stay where they are. Moving one half sideways " +
    "afterwards adds a connecting wall between them. newWall and newCorner choose the new ids.",
  capability: "edit",
  input: z.strictObject({
    wall: id,
    distance: z.number().positive(),
    newWall: id.optional(),
    newCorner: id.optional(),
  }),
  run(plan, { wall: wallId, distance, newWall = freeId(plan, "w"), newCorner = freeId(plan, "c") }) {
    const wall = plan.walls.get(wallId);
    if (!wall) return unknownElement("wall", wallId);
    if (plan.walls.has(newWall)) return idInUse(newWall);
    if (plan.corners.has(newCorner)) return idInUse(newCorner);

    const cut = add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), distance));
    const corners = new Map(plan.corners).set(newCorner, { id: newCorner, ...cut });
    for (const corner of plan.corners.values()) {
      if (corner.attachedTo === wallId && distanceAlong(plan, wall, corner) > distance) {
        corners.set(corner.id, { ...corner, attachedTo: newWall });
      }
    }
    // Rebuilt in order, so that the halves stay side by side.
    const walls = new Map([...plan.walls].flatMap(([key, value]): [string, typeof wall][] =>
      key === wallId
        ? [[key, { ...wall, end: newCorner }], [newWall, { ...wall, id: newWall, start: newCorner, locked: false }]]
        : [[key, value]],
    ));
    return { plan: { ...plan, corners, walls } satisfies Plan };
  },
});
