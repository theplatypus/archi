import { z } from "zod";
import { withSteps } from "../plan/computed";
import { defineCommand, id, unknownElement } from "./command";

export const deleteSteps = defineCommand({
  name: "delete-steps",
  title: "Delete steps",
  description:
    "Deletes steps. The levels on both sides become one, at the height of the larger one, unless something else still divides them. Steps that were attached to a deleted one stay where they are, with a free end.",
  capability: "delete",
  input: z.strictObject({ steps: z.array(id).min(1) }),
  run(plan, { steps: ids }) {
    const steps = new Map(plan.steps);
    for (const stepId of ids) {
      if (!plan.steps.has(stepId)) return unknownElement("step", stepId);
      steps.delete(stepId);
    }
    return { plan: withSteps(plan, steps) };
  },
});
