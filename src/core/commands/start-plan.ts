import { z } from "zod";
import { startingPlan } from "../plan/model";
import { defineCommand } from "./command";

export const startPlan = defineCommand({
  name: "start-plan",
  title: "Start again",
  description:
    "Replaces the whole plan of one floor, locked walls included, with a starting shape. rectangle is one room of 10,000 by 8,000 " +
    "mm inside. l-shape is one room of 65 square metres. blank has no walls. The other floors stay, and so do the name and the heights of this one. Undo brings the previous plan back.",
  capability: "replace",
  input: z.strictObject({ shape: z.enum(["rectangle", "l-shape", "blank"]) }),
  run: (_plan, { shape }) => ({ plan: startingPlan(shape) }),
});
