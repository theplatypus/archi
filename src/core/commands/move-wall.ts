import { z } from "zod";
import { cornerOf, directionOf, freeId, sideways, wallOf, wallsAt } from "../plan/model";
import { add, areInLine, cross, meet } from "../plan/vector";
import { MOVES_ASIDE, defineCommand, id, position, unknownElement } from "./command";

export const moveWall = defineCommand({
  name: "move-wall",
  title: "Move wall",
  description:
    "Moves a wall sideways, keeping its direction. The walls it meets keep their direction and get longer or shorter. " +
    "Where a wall in line with it stays behind, a connecting wall of the same thickness joins them, at least 80 mm " +
    "long. It disappears when the two are in line again. distance is in millimetres: positive moves the wall to its " +
    "right, negative to its left, facing from its start to its end." +
    MOVES_ASIDE,
  capability: "edit",
  moves: true,
  input: z.strictObject({ wall: id, distance: position }),
  run(before, { wall: wallId, distance }) {
    const wall = before.walls.get(wallId);
    if (!wall) return unknownElement("wall", wallId);
    if (distance === 0) return { plan: before };
    const direction = directionOf(before, wall);
    const shift = sideways(before, wall, distance);
    const line = add(cornerOf(before, wall.start), shift);
    const placed = new Set<string>();
    let plan = before;
    for (const end of ["start", "end"] as const) {
      const corner = cornerOf(before, wall[end]);
      const moved = add(corner, shift);
      const neighbours = wallsAt(before, corner.id)
        .filter((other) => other.id !== wallId)
        .map((other) => directionOf(before, other));
      if (corner.attachedTo === undefined && neighbours.some((other) => areInLine(direction, other))) {
        // The neighbour in line keeps the corner, and this wall gets its own.
        const [newCorner, newWall] = [freeId(plan, "c"), freeId(plan, "w")];
        const own = plan.walls.get(wallId) ?? wall;
        const [start, stop] = end === "start" ? [corner.id, newCorner] : [newCorner, corner.id];
        plan = {
          ...plan,
          corners: new Map(plan.corners).set(newCorner, { id: newCorner, ...moved }),
          walls: new Map(plan.walls)
            .set(wallId, { ...own, [end]: newCorner })
            .set(newWall, { ...wall, id: newWall, start, end: stop, locked: false }),
        };
        placed.add(newCorner);
        continue;
      }
      // Slides along the wall it is attached to, or the neighbour that is most across. A free end just moves along.
      const guide =
        corner.attachedTo === undefined
          ? neighbours.sort((a, b) => Math.abs(cross(direction, b)) - Math.abs(cross(direction, a)))[0]
          : directionOf(before, wallOf(before, corner.attachedTo));
      const to = guide && !areInLine(direction, guide) ? meet(line, direction, corner, guide) : undefined;
      plan = { ...plan, corners: new Map(plan.corners).set(corner.id, { ...corner, ...(to ?? moved) }) };
      placed.add(corner.id);
    }
    return { plan, placed };
  },
});
