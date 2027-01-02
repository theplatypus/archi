import { z } from "zod";
import { LIMITS, type Plan, cornerOf, directionOf, distanceAlong, endsOf, freeId } from "../plan/model";
import { add, distance as distanceBetween, scale } from "../plan/vector";
import { edgesOf } from "../plan/openings";
import { handOver } from "../plan/steps";
import { defineCommand, id, idInUse, impossible, unknownElement } from "./command";

export const splitWall = defineCommand({
  name: "split-wall",
  title: "Split wall",
  description:
    "Cuts a wall in two walls in line, at a distance in millimetres from its start. The first half keeps the id of the " +
    "wall, and the second half gets a new one. Walls and steps attached along it and openings stay where they are. A wall can't be cut through an opening. Moving one half sideways " +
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
    // Checked here, because a half of a millimetre would disappear like an empty connecting wall.
    const shortest = Math.min(distance, distanceBetween(...endsOf(plan, wall)) - distance);
    if (!wall.locked && shortest < LIMITS.wallLength.min) return impossible("too-short", wallId);

    const cut = add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), distance));
    const corners = new Map(plan.corners).set(newCorner, { id: newCorner, ...cut });
    for (const corner of plan.corners.values()) {
      if (corner.attachedTo === wallId && distanceAlong(plan, wall, corner) > distance) {
        corners.set(corner.id, { ...corner, attachedTo: newWall });
      }
    }
    const openings = new Map(plan.openings);
    for (const opening of plan.openings.values()) {
      const { from, to } = edgesOf(opening);
      if (opening.wall !== wallId || distance >= to - 0.01) continue;
      if (distance > from + 0.01) return impossible("in-the-way", wallId, opening.id);
      openings.set(opening.id, { ...opening, wall: newWall, at: opening.at - distance });
    }
    // Rebuilt in order, so that the halves stay side by side.
    const walls = new Map([...plan.walls].flatMap(([key, value]): [string, typeof wall][] =>
      key === wallId
        ? [[key, { ...wall, end: newCorner }], [newWall, { ...wall, id: newWall, start: newCorner, locked: false }]]
        : [[key, value]],
    ));
    const steps = handOver(plan, wallId, (point) => distanceAlong(plan, wall, point) > distance, newWall);
    return { plan: { ...plan, corners, walls, openings, steps } satisfies Plan };
  },
});
