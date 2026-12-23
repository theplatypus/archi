import { z } from "zod";
import { type Corner, LIMITS, type Plan, THICKNESS, type Wall, cornerOf, directionOf, freeId } from "../plan/model";
import { REASONS } from "../plan/rules";
import { add, scale } from "../plan/vector";
import { type Refusal, defineCommand, id, idInUse, position, unknownElement } from "./command";

const end = z.union([
  z.strictObject({ corner: id }),
  z.strictObject({ wall: id, distance: z.number().positive(), newCorner: id.optional() }),
  z.strictObject({ x: position, y: position, newCorner: id.optional() }),
]);

export const addWall = defineCommand({
  name: "add-wall",
  title: "Add wall",
  description:
    "Adds a straight wall between two ends. Each end is an existing corner, a place along a wall at a distance in " +
    "millimetres from its start, or a new point. A wall that ends along another one doesn't cut it, and stays attached " +
    "to it when either moves. Positions are those of the middle of the new wall. By default a wall is 300 mm thick and " +
    "a partition 70 mm. newWall and newCorner choose the new ids.",
  capability: "edit",
  input: z.strictObject({
    from: end,
    to: end,
    kind: z.enum(["wall", "partition"]),
    thickness: z.number().min(LIMITS.thickness.min).max(LIMITS.thickness.max).optional(),
    newWall: id.optional(),
  }),
  run(before, { from, to, kind, thickness = THICKNESS[kind], newWall = freeId(before, "w") }) {
    if (before.walls.has(newWall)) return idInUse(newWall);
    const start = placeEnd(before, from);
    if ("refusal" in start) return start;
    const stop = placeEnd(start.plan, to);
    if ("refusal" in stop) return stop;
    if (start.corner === stop.corner) {
      const reason = "too-short";
      return { refusal: { code: "impossible", message: `${REASONS[reason]}.`, reason, wall: newWall } };
    }
    const wall: Wall = { id: newWall, start: start.corner, end: stop.corner, kind, thickness, reference: "middle", locked: false };
    return { plan: { ...stop.plan, walls: new Map(before.walls).set(newWall, wall) } };
  },
});

type Placed = { readonly plan: Plan; readonly corner: string } | { readonly refusal: Refusal };

function placeEnd(plan: Plan, end: z.infer<typeof addWall.input>["from"]): Placed {
  if ("corner" in end) return plan.corners.has(end.corner) ? { plan, corner: end.corner } : unknownElement("corner", end.corner);
  const { newCorner = freeId(plan, "c") } = end;
  if (plan.corners.has(newCorner)) return idInUse(newCorner);
  let corner: Corner;
  if ("wall" in end) {
    const host = plan.walls.get(end.wall);
    if (!host) return unknownElement("wall", end.wall);
    const at = add(cornerOf(plan, host.start), scale(directionOf(plan, host), end.distance));
    corner = { id: newCorner, ...at, attachedTo: host.id };
  } else {
    corner = { id: newCorner, x: end.x, y: end.y };
  }
  return { plan: { ...plan, corners: new Map(plan.corners).set(newCorner, corner) }, corner: newCorner };
}
