import { z } from "zod";
import { startingPlan } from "../plan/model";
import { defineCommand } from "./command";

export const startPlan = defineCommand({
  name: "start-plan",
  title: "Start again",
  description:
    "Replaces the whole plan, locked walls included, with a starting shape. rectangle is one room of 10,000 by 8,000 " +
    "mm inside. l-shape is one room of 65 square metres. blank has no walls. Undo brings the previous plan back.",
  capability: "replace",
  input: z.strictObject({ shape: z.enum(["rectangle", "l-shape", "blank"]) }),
  run: (_plan, { shape }) => ({ plan: startingPlan(shape) }),
});
