// Lines and ends of steps, how they follow what they are attached to, and when they are possible. See data-model.md of levels.
import { computed, withSteps } from "./computed";
import { type FloorStep, LIMITS, type Plan, type StepHost, directionOf, endsOf } from "./model";
import type { Room } from "./rooms";
import type { Problem } from "./rules";
import { type Point, add, contains, cross, distance, distanceToSegment, dot, meet, scale, subtract, surrounds, unit } from "./vector";

export interface Line {
  readonly start: Point;
  readonly end: Point;
}

export type StepEnd = "from" | "to";

/** Shorter than this, an attached end is at the very end of its wall. Also how far attached ends are left out when steps are compared. */
const TOUCHING = 1;
const ON_THE_LINE = 0.05;
const SETTLED = 0.001;
/** Two lines that go back over each other, closer than about 5°. */
const CLOSEST_ANGLE = Math.cos((5 * Math.PI) / 180);

export function linesOf({ points, closed }: Pick<FloorStep, "points" | "closed">): Line[] {
  const lines = points.slice(1).map((end, i) => ({ start: points[i] ?? end, end }));
  const [first, last] = [points[0], points.at(-1)];
  return closed && first && last ? [...lines, { start: last, end: first }] : lines;
}

export const directionOfLine = ({ start, end }: Line): Point => unit(subtract(end, start));

const indexOf = ({ points }: FloorStep, end: StepEnd): number => (end === "from" ? 0 : points.length - 1);

/** The point of an end, and the one beside it. */
function endOf(step: FloorStep, end: StepEnd): readonly [Point, Point] {
  const at = indexOf(step, end);
  const point = step.points[at];
  const beside = step.points[end === "from" ? 1 : at - 1];
  if (!point || !beside) throw new Error(`The step ${step.id} has too few points.`);
  return [point, beside];
}

/** The lines on which an attached end can be: one for a wall, and all of those of a step. */
function linesOfHost(plan: Plan, host: StepHost): readonly Line[] | undefined {
  if ("step" in host) {
    const step = plan.steps.get(host.step);
    return step && linesOf(step);
  }
  const wall = plan.walls.get(host.wall);
  if (!wall) return undefined;
  const [start, end] = endsOf(plan, wall);
  return [{ start, end }];
}

const nearestOn = ({ start, end }: Line, p: Point): Point => {
  const along = subtract(end, start);
  return add(start, scale(along, Math.max(0, Math.min(1, dot(subtract(p, start), along) / (dot(along, along) || 1)))));
};

/** The place on a step that is the nearest to a point. */
export function placeOnStep(step: FloorStep, p: Point): Point {
  const places = linesOf(step).map((line) => nearestOn(line, p));
  return places.reduce((best, place) => (distance(place, p) < distance(best, p) ? place : best));
}

/** The place on the line of a wall that is the nearest to a point, beyond its ends too. */
export function placeOnWall(plan: Plan, id: string, p: Point): Point {
  const wall = plan.walls.get(id);
  if (!wall) return p;
  const [start] = endsOf(plan, wall);
  const direction = directionOf(plan, wall);
  return add(start, scale(direction, dot(subtract(p, start), direction)));
}

/** Where the line through a point meets what an end is attached to. Nearest to the point when there are several, and undefined when it never does. */
export function slideTo(plan: Plan, host: StepHost, p: Point, direction: Point): Point | undefined {
  const lines = linesOfHost(plan, host) ?? [];
  const isStep = "step" in host;
  const places = lines.flatMap((line) => {
    const place = meet(p, direction, line.start, directionOfLine(line));
    // Past the end of a wall, the rules say why it isn't possible. Past that of a line of a step, another line may be there.
    return place && (!isStep || lines.length === 1 || distanceToSegment(place, line.start, line.end) < ON_THE_LINE) ? [place] : [];
  });
  return places.sort((a, b) => distance(a, p) - distance(b, p))[0];
}

const isOn = (lines: readonly Line[], p: Point, tolerance: number) => lines.some(({ start, end }) => distanceToSegment(p, start, end) <= tolerance);

export function withPoint(step: FloorStep, at: number, point: Point): FloorStep {
  return { ...step, points: step.points.map((p, i) => (i === at ? { x: point.x, y: point.y } : p)) };
}

function freed(step: FloorStep, end: StepEnd): FloorStep {
  const { [end]: _, ...others } = step;
  return others;
}

/**
 * After something changed, attached ends slide in the direction of their own line, as the end of a partition does. An end whose wall or step
 * is gone becomes a free one. A step may be attached to one that is itself attached, hence the passes.
 */
export function followSteps(before: Plan, after: Plan): Plan {
  if (after.steps.size === 0 || (after.steps === before.steps && after.walls === before.walls && after.corners === before.corners)) return after;
  let plan = after;
  for (let pass = 0; pass <= after.steps.size; pass++) {
    const steps = new Map(plan.steps);
    let moved = false;
    for (const id of plan.steps.keys()) {
      for (const end of ["from", "to"] as const) {
        const step = steps.get(id);
        const host = step?.[end];
        if (!step || !host) continue;
        const lines = linesOfHost({ ...plan, steps }, host);
        if (!lines) {
          steps.set(id, freed(step, end));
          moved = true;
          continue;
        }
        const [point, beside] = endOf(step, end);
        if (isOn(lines, point, SETTLED)) continue;
        // Once it has slid past the end of a wall, it stays there for the rules to refuse.
        const place = slideTo({ ...plan, steps }, host, point, unit(subtract(point, beside)));
        if (!place || distance(place, point) < SETTLED) continue;
        steps.set(id, withPoint(step, indexOf(step, end), place));
        moved = true;
      }
    }
    if (!moved) break;
    plan = withSteps(plan, steps);
  }
  return plan;
}

/** After a wall was cut in two, ends that are further along it than the cut belong to its second half. */
export function handOver(plan: Plan, wall: string, isBeyond: (p: Point) => boolean, newWall: string): Plan["steps"] {
  const steps = new Map(plan.steps);
  for (const step of plan.steps.values()) {
    for (const end of ["from", "to"] as const) {
      const host = step[end];
      if (host && "wall" in host && host.wall === wall && isBeyond(endOf(step, end)[0])) steps.set(step.id, { ...(steps.get(step.id) ?? step), [end]: { wall: newWall } });
    }
  }
  return steps;
}

/** Only about steps. Walls may cross them, and what is on them doesn't matter. */
export function stepProblem(plan: Plan): Problem | undefined {
  if (plan.steps.size === 0) return undefined;
  const steps = [...plan.steps.values()];
  for (const step of steps) {
    if (linesOf(step).some(({ start, end }) => !(distance(start, end) >= LIMITS.wallLength.min - 1e-6))) return { reason: "too-short", step: step.id };
    const left = (["from", "to"] as const).find((end) => isLeftBehind(plan, step, end));
    const host = left && step[left];
    if (host) return { reason: "step-in-the-way", step: step.id, ...("wall" in host ? { wall: host.wall } : {}) };
  }
  return crossingProblem(steps);
}

function isLeftBehind(plan: Plan, step: FloorStep, end: StepEnd): boolean {
  const host = step[end];
  if (!host) return false;
  const lines = linesOfHost(plan, host) ?? [];
  const [point] = endOf(step, end);
  if (("step" in host && host.step === step.id) || !isOn(lines, point, ON_THE_LINE)) return true;
  if ("step" in host && plan.steps.get(host.step)?.closed) return false;
  const [first, last] = [lines[0]?.start, lines.at(-1)?.end];
  return !first || !last || distance(point, first) < TOUCHING || distance(point, last) < TOUCHING;
}

/** The lines, without the last millimetre of an attached end, where it may touch. */
function linesToCompare(step: FloorStep): Line[] {
  const lines = linesOf(step);
  const [first, last] = [lines[0], lines.at(-1)];
  if (step.from && first) lines[0] = { ...first, start: add(first.start, scale(directionOfLine(first), TOUCHING)) };
  const end = lines.at(-1) ?? last;
  if (step.to && end) lines[lines.length - 1] = { ...end, end: subtract(end.end, scale(directionOfLine(end), TOUCHING)) };
  return lines;
}

/** Names the older of two steps, because the other one may be new. */
function crossingProblem(steps: readonly FloorStep[]): Problem | undefined {
  const all = steps.map((step) => ({ step, lines: linesToCompare(step) }));
  for (const [i, a] of all.entries()) {
    if (crossesItself(a.step, a.lines)) return { reason: "steps-cross", step: a.step.id };
    for (const b of all.slice(i + 1)) {
      if (a.lines.some((line) => b.lines.some((other) => touch(line, other)))) return { reason: "steps-cross", step: a.step.id };
    }
  }
  return undefined;
}

function crossesItself({ closed }: FloorStep, lines: readonly Line[]): boolean {
  return lines.some((line, i) =>
    lines.slice(i + 1).some((other, k) => {
      const isNext = k === 0;
      const isLastOfClosed = closed && i === 0 && i + 1 + k === lines.length - 1;
      if (!isNext && !isLastOfClosed) return touch(line, other);
      // Lines that share a point only cross by going back over each other.
      return -dot(directionOfLine(line), directionOfLine(other)) > CLOSEST_ANGLE;
    }),
  );
}

/** Whether two lines cross, or come as close as rounding. */
export function touch(a: Line, b: Line): boolean {
  if (Math.min(a.start.x, a.end.x) > Math.max(b.start.x, b.end.x) + ON_THE_LINE || Math.min(b.start.x, b.end.x) > Math.max(a.start.x, a.end.x) + ON_THE_LINE) return false;
  if (Math.min(a.start.y, a.end.y) > Math.max(b.start.y, b.end.y) + ON_THE_LINE || Math.min(b.start.y, b.end.y) > Math.max(a.start.y, a.end.y) + ON_THE_LINE) return false;
  return (
    partOfCrossing(a, b) !== undefined ||
    [a.start, a.end].some((p) => distanceToSegment(p, b.start, b.end) < ON_THE_LINE) ||
    [b.start, b.end].some((p) => distanceToSegment(p, a.start, a.end) < ON_THE_LINE)
  );
}

/** How far along the first line it crosses the second one, from 0 to 1. */
export function partOfCrossing(a: Line, b: Line): number | undefined {
  const [d, e, between] = [subtract(a.end, a.start), subtract(b.end, b.start), subtract(b.start, a.start)];
  const k = cross(d, e);
  if (Math.abs(k) < 1e-9 * Math.hypot(d.x, d.y) * Math.hypot(e.x, e.y) || k === 0) return undefined;
  const [t, u] = [cross(between, e) / k, cross(between, d) / k];
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : undefined;
}

export const isInRoom = (room: Room, p: Point): boolean => surrounds(room.outline, p) && !room.standing.some((outline) => contains(outline, p));

/** Whether a step is inside one room from start to end. What an attached end has inside its own wall doesn't count. */
export function staysInRoom(plan: Plan, step: FloorStep): boolean {
  const { rooms, walls } = computed(plan);
  const faces = rooms.flatMap((room) => [room.outline, ...room.standing]).flatMap((outline) => linesOf({ points: outline, closed: true }));
  const bodyOf = (host: StepHost | undefined) => (host && "wall" in host ? walls.get(host.wall)?.points : undefined);
  const lines = linesOf(step);
  const found = new Set<Room | undefined>();
  for (const [i, line] of lines.entries()) {
    const size = distance(line.start, line.end);
    const cuts = [0, 1, ...faces.flatMap((face) => partOfCrossing(line, face) ?? [])].sort((a, b) => a - b);
    for (const [k, to] of cuts.entries()) {
      const from = cuts[k - 1] ?? to;
      if ((to - from) * size < TOUCHING) continue;
      const middle = add(line.start, scale(subtract(line.end, line.start), (from + to) / 2));
      const bodies = [i === 0 ? bodyOf(step.from) : undefined, i === lines.length - 1 ? bodyOf(step.to) : undefined];
      const room = rooms.find((one) => isInRoom(one, middle));
      if (!room && bodies.some((body) => body && contains(body, middle))) continue;
      found.add(room);
    }
  }
  return found.size === 1 && !found.has(undefined);
}

/** Why a step that is still being drawn can't go on from these points. Its last one isn't attached to anything yet. */
export function drawnProblem(plan: Plan, points: readonly Point[], from: StepHost | undefined): Problem["reason"] | undefined {
  // No id that is given can be empty.
  const step: FloorStep = { id: "", points, closed: false, ...(from ? { from } : {}) };
  const next = withSteps(plan, new Map(plan.steps).set(step.id, step));
  return stepProblem(next)?.reason ?? (staysInRoom(next, step) ? undefined : "step-outside");
}
