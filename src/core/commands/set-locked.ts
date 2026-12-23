import { z } from "zod";
import { defineCommand, id, unknownElement } from "./command";

export const setLocked = defineCommand({
  name: "set-locked",
  title: "Lock or unlock",
  description:
    "Locks walls in place, or unlocks them. A locked wall can't be moved, resized, split or deleted, and any command " +
    "that would do so is refused. Other walls may still be attached along it and slide along it.",
  capability: "lock",
  input: z.strictObject({ walls: z.array(id).min(1), locked: z.boolean() }),
  run(plan, { walls: ids, locked }) {
    const walls = new Map(plan.walls);
    for (const wallId of ids) {
      const wall = walls.get(wallId);
      if (!wall) return unknownElement("wall", wallId);
      walls.set(wallId, { ...wall, locked });
    }
    return { plan: { ...plan, walls } };
  },
});
