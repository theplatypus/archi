import { z } from "zod";
import { withLevels, withSteps } from "../plan/computed";
import { keepLevels } from "../plan/keep-levels";
import { type Space, sideOfLine, spacesIn, storedIn, withHeight } from "../plan/levels";
import { type FloorStep, LIMITS, type Level, type Plan, freeId } from "../plan/model";
import { stepProblem, staysInRoom } from "../plan/steps";
import { type FloorGiven, type Outcome, defineCommand, id, idInUse, impossibleStep, levelHeight, placeOfStep, reachesCeiling, refusedFor, stepPlace, wrongStep } from "./command";

/** How much higher the smaller side of a new step is, in millimetres. */
const USUAL_STEP = 150;

export const addStep = defineCommand({
  name: "add-step",
  title: "Add step",
  description:
    "Draws a step: a line where two levels of a room meet, such as the edge of a platform or of a sunken part. It isn't a wall, and changes no room, no area and no size of a wall. " +
    "points are its places in order. It goes from a wall or a step to another one, so the first and the last point are each a place along a wall, at a distance in millimetres from its start, or the place on a step that is the nearest to x and y. " +
    "With closed, its last point is joined to the first one, which makes a platform, and all points are x and y. A step stays inside one room and can't cross another step or itself. " +
    "The smaller of the two levels that it makes is then 150 mm higher than before, or at height, and the answer gives a point in it, called level. set-level changes the heights later. newStep chooses the new id.",
  capability: "edit",
  input: z.strictObject({
    points: z.array(stepPlace).min(LIMITS.stepPoints.min).max(LIMITS.stepPoints.max),
    closed: z.boolean().optional(),
    height: levelHeight.optional(),
    newStep: id.optional(),
  }),
  run(plan, { points: places, closed = false, height, newStep = freeId(plan, "t") }, floor) {
    if (plan.steps.has(newStep)) return idInUse(newStep);
    if (closed && places.length < LIMITS.stepPoints.minClosed) return wrongStep("A closed step has at least 3 points.", "points: too few");
    const placed = [];
    for (const [i, place] of places.entries()) {
      const isEnd = !closed && (i === 0 || i === places.length - 1);
      const found = placeOfStep(plan, place);
      if ("refusal" in found) return found;
      if (isEnd !== (found.host !== undefined)) {
        return isEnd
          ? wrongStep("A step goes from a wall or a step to another one, or back to its start.", `points.${i}: name a wall or a step`)
          : wrongStep("Only the ends of a step are attached to something.", `points.${i}: give x and y`);
      }
      placed.push(found);
    }
    const [from, to] = [placed[0]?.host, placed.at(-1)?.host];
    const step: FloorStep = { id: newStep, points: placed.map(({ point }) => point), closed, ...(from && to && !closed ? { from, to } : {}) };
    const next = withSteps(plan, new Map(plan.steps).set(newStep, step));
    const problem = stepProblem(next);
    if (problem) return refusedFor(problem, next);
    if (!staysInRoom(next, step)) return impossibleStep("step-outside", newStep);
    return raised(keepLevels(plan, next), newStep, height, floor);
  },
});

/** Gives the smaller side its height. There is none when the step divides nothing, as between a wall and one that stands free. */
function raised(plan: Plan, step: string, asked: number | undefined, { ceiling }: FloorGiven): Outcome {
  const smaller = smallerSide(spacesIn(plan), step);
  if (!smaller) return { plan };
  const was: Level = storedIn(plan.levels, smaller) ?? { ...smaller.inside, height: 0 };
  const reaches = (height: number) => was.ceiling === undefined && height >= ceiling;
  const usual = was.height + USUAL_STEP;
  const height = asked ?? (usual > LIMITS.levelHeight.max || reaches(usual) ? was.height : usual);
  const level = { ...was, height };
  if (asked !== undefined && reaches(asked)) return reachesCeiling(plan, level);
  const { x, y } = smaller.inside;
  return { plan: withLevels(plan, withHeight(plan.levels, smaller, level)), level: { x, y } };
}

function smallerSide(spaces: readonly Space[], step: string): Space | undefined {
  const on = (side: "left" | "right") => spaces.find(({ edges }) => edges.has(sideOfLine(step, 0, side)));
  const [left, right] = [on("left"), on("right")];
  if (!left || !right || left === right) return undefined;
  // Less than a square millimetre is a rounding: both are then the same size.
  return left.area < right.area - 1 ? left : right;
}
