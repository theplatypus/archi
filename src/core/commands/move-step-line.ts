import { z } from "zod";
import { withSteps } from "../plan/computed";
import { type FloorStep, LIMITS, type Plan } from "../plan/model";
import { directionOfLine, linesOf, slideTo } from "../plan/steps";
import { type Point, add, areInLine, distance as distanceBetween, dot, meet, rightOf, scale } from "../plan/vector";
import { defineCommand, id, impossibleStep, position, unknownElement, wrongStep } from "./command";

/** A connecting line of less than this is gone. */
const GONE = 1;

export const moveStepLine = defineCommand({
  name: "move-step-line",
  title: "Move step",
  description:
    "Moves one line of a step sideways, keeping its direction. The lines beside it keep their direction and get longer or shorter, and an end slides along what it is attached to. " +
    "line is counted from 1, and that of a closed step from its last point to its first one is the last. distance is in millimetres: positive to the right of the line, negative to its left, facing from its first point to its second one.",
  capability: "edit",
  input: z.strictObject({ step: id, line: z.number().int().positive(), distance: position }),
  run(plan, { step: stepId, line: number, distance }) {
    const step = plan.steps.get(stepId);
    if (!step) return unknownElement("step", stepId);
    const lines = linesOf(step);
    const line = lines[number - 1];
    if (!line) return wrongStep(`The step ${stepId} has ${lines.length} ${lines.length === 1 ? "line" : "lines"}.`, "line: too high");
    if (distance === 0) return { plan };
    const points = tidied(moved(plan, step, number - 1, distance), step.closed);
    if (points.length > LIMITS.stepPoints.max) return wrongStep(`A step has at most ${LIMITS.stepPoints.max} points.`, "line: too many points");
    const next = { ...step, points };
    // Past the far end of a line beside it, that line would turn round.
    const wasTurned = linesOf(next).length === lines.length && linesOf(next).some((one, i) => dot(directionOfLine(one), directionOfLine(lines[i] ?? one)) < 0);
    if (wasTurned) return impossibleStep("too-short", stepId);
    return { plan: withSteps(plan, new Map(plan.steps).set(stepId, next)) };
  },
});

function moved(plan: Plan, step: FloorStep, index: number, by: number): Point[] {
  const lines = linesOf(step);
  const line = lines[index];
  if (!line) return [...step.points];
  const direction = directionOfLine(line);
  const shift = scale(rightOf(direction), by);
  const beside = (i: number) => (step.closed ? lines.at(i % lines.length) : lines[i]);
  const place = (p: Point, neighbour: ReturnType<typeof beside>, host: FloorStep["from"]): { readonly point: Point; readonly stays?: Point } => {
    const point = add(p, shift);
    if (!neighbour) return { point: (host && slideTo(plan, host, point, direction)) ?? point };
    const along = directionOfLine(neighbour);
    // As for walls: a neighbour in line stays, and a connecting line joins the two.
    if (areInLine(direction, along)) return { point, stays: p };
    return { point: meet(point, direction, p, along) ?? point };
  };
  const start = place(line.start, index === 0 && !step.closed ? undefined : beside(index - 1), step.from);
  const end = place(line.end, beside(index + 1), step.to);
  const isClosing = index === step.points.length - 1;
  return step.points.flatMap((p, i) => {
    if (i === index) return [...(start.stays ? [start.stays] : []), start.point, ...(isClosing && end.stays ? [end.point] : [])];
    if (i === (index + 1) % step.points.length) return end.stays ? [...(isClosing ? [] : [end.point]), end.stays] : [end.point];
    return [p];
  });
}

/** Without the connecting lines that are gone once their neighbours are in line again. */
function tidied(points: readonly Point[], closed: boolean): Point[] {
  return points.filter((p, i) => {
    const next = points[i + 1] ?? (closed ? points[0] : undefined);
    if (!next || distanceBetween(p, next) >= GONE) return true;
    const [before, after] = [points[i - 1] ?? (closed ? points.at(-1) : undefined), points[i + 2] ?? (closed ? points[(i + 2) % points.length] : undefined)];
    if (!before || !after) return true;
    const [a, b] = [directionOfLine({ start: before, end: p }), directionOfLine({ start: next, end: after })];
    return !areInLine(a, b) || dot(a, b) < 0;
  });
}
