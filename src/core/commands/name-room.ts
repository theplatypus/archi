import { z } from "zod";
import { computed } from "../plan/computed";
import { LIMITS } from "../plan/model";
import { contains } from "../plan/vector";
import { defineCommand, position } from "./command";

export const nameRoom = defineCommand({
  name: "name-room",
  title: "Name room",
  description:
    "Names the room around a point, such as the one that describe-plan calls inside. The name stays with the room when " +
    "its walls move. An empty name restores the default one.",
  capability: "edit",
  input: z.strictObject({ x: position, y: position, name: z.string().trim().max(LIMITS.roomName.max) }),
  run(plan, { x, y, name }) {
    const room = computed(plan).rooms.find(({ outline }) => contains(outline, { x, y }));
    if (!room) return { refusal: { code: "unknown-element", message: `There is no room at ${x}, ${y}.`, id: `${x}, ${y}` } };
    if (name === (room.name ?? "")) return { plan };
    const others = plan.rooms.filter((named) => !contains(room.outline, named));
    return { plan: { ...plan, rooms: name === "" ? others : [...others, { name, ...room.labelAt }] } };
  },
});
