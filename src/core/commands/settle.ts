// What follows every command: attached corners follow their wall, and connecting walls of zero length disappear.
import { type Corner, type Plan, type Wall, attachedTo, cornerOf, directionOf, endsOf, otherEnd, wallOf, wallsAt } from "../plan/model";
import { add, areInLine, cross, distance, dot, meet, scale, subtract, unit } from "../plan/vector";

const ON_THE_LINE = 0.001;
const GONE = 1;

export function settle(before: Plan, after: Plan, placed: ReadonlySet<string> = new Set()): Plan {
  if (after.walls === before.walls && after.corners === before.corners) return after;
  return dropEmptyWalls(followHosts(before, after, placed));
}

/**
 * An attached corner with a single wall slides in that wall's direction, so that the wall doesn't turn. With several
 * walls it takes the nearest point. A corner may be attached to a wall that is itself attached, hence the passes.
 */
function followHosts(before: Plan, after: Plan, placed: ReadonlySet<string>): Plan {
  const attached = [...after.corners.values()].filter((corner) => corner.attachedTo !== undefined && !placed.has(corner.id));
  let plan = after;
  for (let pass = 0; pass < attached.length + 1; pass++) {
    let moved = false;
    for (const { id } of attached) {
      const corner = cornerOf(plan, id);
      const host = plan.walls.get(corner.attachedTo ?? "");
      if (!host) continue;
      const [start] = endsOf(plan, host);
      const direction = directionOf(plan, host);
      if (Math.abs(cross(subtract(corner, start), direction)) < ON_THE_LINE) continue;
      const nearest = add(start, scale(direction, dot(subtract(corner, start), direction)));
      plan = withCorner(plan, { ...corner, ...(slideAlongOwnWall(before, plan, id, host) ?? nearest) });
      moved = true;
    }
    if (!moved) break;
  }
  return plan;
}

function slideAlongOwnWall(before: Plan, plan: Plan, id: string, host: Wall) {
  const walls = wallsAt(plan, id);
  const own = walls[0];
  if (!own || walls.length > 1) return undefined;
  const far = otherEnd(own, id);
  const [was, farWas] = [before.corners.get(id), before.corners.get(far)];
  if (!was || !farWas) return undefined;
  return meet(cornerOf(plan, far), unit(subtract(was, farWas)), cornerOf(plan, host.start), directionOf(plan, host));
}

const withCorner = (plan: Plan, corner: Corner): Plan => ({ ...plan, corners: new Map(plan.corners).set(corner.id, corner) });

const holdsSomething = (plan: Plan, wall: string) =>
  attachedTo(plan, wall).length > 0 ||
  [...plan.steps.values()].some(({ from, to }) => [from, to].some((host) => host && "wall" in host && host.wall === wall)) ||
  [...plan.openings.values()].some((opening) => opening.wall === wall);

/**
 * Only a wall that connects two walls in line disappears. Any other wall that gets this short is refused as too short,
 * because a move must not delete it.
 */
function dropEmptyWalls(plan: Plan): Plan {
  let result = plan;
  for (const { id } of plan.walls.values()) {
    const wall = wallOf(result, id);
    const [start, end] = endsOf(result, wall);
    if (distance(start, end) > GONE || holdsSomething(result, id)) continue;
    const directions = (corner: string) => wallsAt(result, corner).filter((other) => other.id !== id).map((other) => directionOf(result, other));
    const after = directions(end.id);
    if (!directions(start.id).some((a) => after.some((b) => areInLine(a, b)))) continue;
    const walls = new Map(result.walls);
    const corners = new Map(result.corners);
    walls.delete(id);
    corners.delete(end.id);
    const host = start.attachedTo ?? end.attachedTo;
    if (host !== undefined) corners.set(start.id, { ...start, attachedTo: host });
    for (const other of wallsAt({ ...result, walls }, end.id)) {
      walls.set(other.id, {
        ...other,
        start: other.start === end.id ? start.id : other.start,
        end: other.end === end.id ? start.id : other.end,
      });
    }
    result = { ...result, walls, corners };
  }
  return result;
}
