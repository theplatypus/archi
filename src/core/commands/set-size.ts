import { z } from "zod";
import { computed } from "../plan/computed";
import { LIMITS, type Plan, cornerOf, directionOf, wallOf, wallsAt } from "../plan/model";
import type { Face } from "../plan/rooms";
import { add, areInLine, dot, rightOf, scale } from "../plan/vector";
import { type FloorGiven, type Outcome, MOVES_ASIDE, defineCommand, id, unknownElement } from "./command";
import { moveCorner } from "./move-corner";
import { moveWall } from "./move-wall";
import { settle } from "./settle";

const CLOSE_ENOUGH = 0.001;
/** One step is enough when angles are kept. When a corner moves alone, each step gets much closer. */
const MOST_STEPS = 40;

export const setSize = defineCommand({
  name: "set-size",
  title: "Set size",
  description:
    "Gives one size of a wall an exact length in millimetres. wall, side, from and to name the size, as describe-plan " +
    "lists it. moves chooses which end moves: the one at from, the one at to, or both by half. With keepAngles, the " +
    "wall at that end moves sideways and no angle changes. Without it, only the corner moves and its other walls " +
    "turn. An end attached along another wall always takes that wall with it." +
    MOVES_ASIDE,
  capability: "edit",
  moves: true,
  input: z.strictObject({
    wall: id,
    side: z.enum(["left", "right"]),
    from: id,
    to: id,
    length: z.number().positive().max(LIMITS.size.max),
    moves: z.enum(["from", "to", "both"]),
    keepAngles: z.boolean(),
  }),
  run(before, { wall, side, from, to, length, moves, keepAngles }, floor) {
    if (!before.walls.has(wall)) return unknownElement("wall", wall);
    const find = (plan: Plan) => facesWithNeighbours(plan).find(({ face }) => isFace(face, { wall, side, from, to }));
    let plan = before;
    let found = find(plan);
    if (!found) return { refusal: { code: "unknown-element", message: `Wall ${wall} has no such size.`, id: wall } };
    for (let step = 0; found && step < MOST_STEPS; step++) {
      const gap = length - found.face.length;
      if (Math.abs(gap) < CLOSE_ENOUGH) return { plan };
      const by = moves === "both" ? gap / 2 : gap;
      if (moves !== "from") plan = pushEnd(plan, found.face, "to", found.next, by, keepAngles, floor);
      const half = find(plan);
      // Moving the first end made a wall disappear, and the size with it.
      if (!half) break;
      if (moves !== "to") plan = pushEnd(plan, half.face, "from", half.previous, by, keepAngles, floor);
      found = find(plan);
    }
    return { refusal: { code: "impossible", message: "That length doesn't fit here.", reason: "no-fit", wall } };
  },
});

interface Neighbours {
  readonly face: Face;
  readonly previous: Face;
  readonly next: Face;
}

const isFace = (face: Face, wanted: Pick<Face, "wall" | "side" | "from" | "to">) =>
  face.wall === wanted.wall && face.side === wanted.side && face.from === wanted.from && face.to === wanted.to;

function facesWithNeighbours(plan: Plan): Neighbours[] {
  const { rooms, outside } = computed(plan);
  return [...rooms.map((room) => room.faces), ...outside].flatMap((faces) =>
    faces.map((face, i) => ({ face, previous: faces.at(i - 1) ?? face, next: faces[(i + 1) % faces.length] ?? face })),
  );
}

/** Makes a face longer at one end, or shorter when `by` is negative. */
function pushEnd(plan: Plan, face: Face, end: "from" | "to", neighbour: Face, by: number, keepAngles: boolean, floor: FloorGiven): Plan {
  const corner = cornerOf(plan, face[end]);
  const shift = scale(face.direction, end === "to" ? by : -by);
  const push = (wall: string) =>
    applied(plan, moveWall.run(plan, { wall, distance: dot(shift, rightOf(directionOf(plan, wallOf(plan, wall)))) }, floor));
  // The end can't leave the wall it is attached to.
  if (corner.attachedTo !== undefined && corner.attachedTo !== face.wall) return push(corner.attachedTo);
  if (keepAngles) {
    const meets = (wall: string) => !areInLine(face.direction, directionOf(plan, wallOf(plan, wall)));
    const others = wallsAt(plan, corner.id).map((wall) => wall.id);
    const wall = [neighbour.wall, ...others].find((id) => id !== face.wall && others.includes(id) && meets(id));
    if (wall !== undefined) return push(wall);
  }
  const { x, y } = add(corner, shift);
  return applied(plan, moveCorner.run(plan, { corner: corner.id, x, y }, floor));
}

const applied = (before: Plan, outcome: Outcome): Plan =>
  "plan" in outcome ? settle(before, outcome.plan, outcome.placed) : before;
