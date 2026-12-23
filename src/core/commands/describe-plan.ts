import { z } from "zod";
import { computed } from "../plan/computed";
import type { Opening, Plan } from "../plan/model";
import { edgesOf, freeSpaces, spaceOf } from "../plan/openings";
import { DEFAULT_ROOM_NAME, type Face } from "../plan/rooms";
import { defineCommand } from "./command";

const round = (value: number, step: number) => Math.round(value / step) * step + 0;
const squareMetres = (area: number) => Number((area / 1e6).toFixed(2));

const describeFace = (face: Face) => ({
  wall: face.wall,
  side: face.side,
  from: face.from,
  to: face.to,
  length: round(face.length, 0.01),
});

/** With the distance to its neighbour on the side of the start of the wall, and on the side of its end. */
function describeOpening(plan: Plan, opening: Opening) {
  const { from, to } = edgesOf(opening);
  const space = spaceOf(plan, opening.id) ?? { from, to };
  return { ...opening, before: round(from - space.from, 0.01), after: round(space.to - to, 0.01) };
}

export function describe(plan: Plan) {
  const { rooms, outside, totalArea } = computed(plan);
  return {
    unit: "mm" as const,
    corners: [...plan.corners.values()].map((corner) => ({ ...corner })),
    walls: [...plan.walls.values()].map((wall) => ({ ...wall })),
    openings: [...plan.openings.values()].map((opening) => describeOpening(plan, opening)),
    freeSpaces: [...plan.walls.keys()].flatMap((wall) =>
      freeSpaces(plan, wall).map(({ from, to }) => ({ wall, from: round(from, 0.01), to: round(to, 0.01) })),
    ),
    rooms: rooms.map((room) => ({
      name: room.name ?? DEFAULT_ROOM_NAME,
      area: squareMetres(room.area),
      inside: { x: round(room.labelAt.x, 1), y: round(room.labelAt.y, 1) },
      sizes: room.faces.map(describeFace),
    })),
    outsideSizes: outside.flat().map(describeFace),
    totalArea: squareMetres(totalArea),
  };
}

export const describePlan = defineCommand({
  name: "describe-plan",
  title: "Describe plan",
  description:
    "Reads the whole plan: corners, walls, doors, windows and plain openings, rooms with their area in square metres, and the size of every wall face " +
    "seen from each room and from outside. Lengths and positions are in millimetres. x grows to the right and y " +
    "grows downwards. A wall's left and right are those of someone facing from its start to its end. A corner with " +
    "attachedTo sits along that wall. The place of an opening, called at, goes from the start of its wall to the middle of the opening. before and after " +
    "are its distances to its neighbours, a corner, a wall or another opening, towards the start and the end of the wall. " +
    "freeSpaces lists where openings can still go on each wall. The point called inside is always in its room. Changes nothing.",
  capability: "read",
  input: z.strictObject({}),
  run: (plan) => ({ plan, data: describe(plan) }),
});
