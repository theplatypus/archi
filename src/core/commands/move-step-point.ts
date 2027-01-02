import { z } from "zod";
import { withSteps } from "../plan/computed";
import type { Plan, StepHost } from "../plan/model";
import { placeOnStep, placeOnWall, withPoint } from "../plan/steps";
import type { Point } from "../plan/vector";
import { defineCommand, id, placeOfStep, stepPlace, unknownElement, wrongStep } from "./command";

export const moveStepPoint = defineCommand({
  name: "move-step-point",
  title: "Move point of step",
  description:
    "Moves one point of a step, counted from 1. The lines that meet there turn and change length, and their other points stay. to is x and y in millimetres. " +
    "For the first or the last point of a step that isn't closed, it may also be a place along a wall, at a distance from its start, or on another step, and the end is then attached there. " +
    "With only x and y, an end that is attached slides along its wall or step to the place nearest to it, and a free end stays free.",
  capability: "edit",
  input: z.strictObject({ step: id, point: z.number().int().positive(), to: stepPlace }),
  run(plan, { step: stepId, point: number, to }) {
    const step = plan.steps.get(stepId);
    if (!step) return unknownElement("step", stepId);
    const at = number - 1;
    if (at >= step.points.length) return wrongStep(`The step ${stepId} has ${step.points.length} points.`, "point: too high");
    const end = step.closed ? undefined : at === 0 ? "from" : at === step.points.length - 1 ? "to" : undefined;
    const found = placeOfStep(plan, to);
    if ("refusal" in found) return found;
    if (found.host && !end) return wrongStep("Only the ends of a step are attached to something.", "to: give x and y");
    const host = found.host ?? (end && step[end]);
    const point = found.host || !host ? found.point : nearestOn(plan, host, found.point);
    const next = { ...withPoint(step, at, point), ...(end && host ? { [end]: host } : {}) };
    return { plan: withSteps(plan, new Map(plan.steps).set(stepId, next)) };
  },
});

function nearestOn(plan: Plan, host: StepHost, p: Point): Point {
  if ("wall" in host) return placeOnWall(plan, host.wall, p);
  const other = plan.steps.get(host.step);
  return other ? placeOnStep(other, p) : p;
}
