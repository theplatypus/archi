import { z } from "zod";
import { defineCommand, id, unknownElement } from "./command";

export const deleteOpenings = defineCommand({
  name: "delete-openings",
  title: "Delete openings",
  description: "Deletes doors, windows and plain openings. The walls they were in are whole again, and don't move.",
  capability: "delete",
  input: z.strictObject({ openings: z.array(id).min(1) }),
  run(plan, { openings: ids }) {
    const openings = new Map(plan.openings);
    for (const openingId of ids) {
      if (!plan.openings.has(openingId)) return unknownElement("opening", openingId);
      openings.delete(openingId);
    }
    return { plan: { ...plan, openings } };
  },
});
