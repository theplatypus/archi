// What a change has altered on the plan, to point it out to the user. See "News" in data-model.md of the MCP server.
import { type Opening, type Plan, type Point, type Wall, add, cornerOf, cross, directionOf, distance, endsOf, scale, subtract, wallOf } from "../core";

/** What an assistant has just done, shown for a moment. */
export interface News {
  /** Another one for each, so that each one is shown from its beginning. */
  readonly id: number;
  readonly message: string;
  /** The walls and openings to highlight. */
  readonly walls: readonly string[];
  readonly openings: readonly string[];
}

/** Millimetres. */
const SAME = 0.01;

/** Walls and openings that are new or different. Not walls that only got longer or shorter, which follow others. */
export function changesBetween(before: Plan, after: Plan): Pick<News, "walls" | "openings"> {
  const isOther = (wall: Wall) => {
    const was = before.walls.get(wall.id);
    if (!was || was.thickness !== wall.thickness || was.kind !== wall.kind || was.locked !== wall.locked) return true;
    const start = cornerOf(before, was.start);
    const direction = directionOf(before, was);
    return endsOf(after, wall).some((corner) => Math.abs(cross(subtract(corner, start), direction)) > SAME);
  };
  const isOtherOpening = (opening: Opening) => {
    const was = before.openings.get(opening.id);
    if (!was || distance(placeOf(before, was), placeOf(after, opening)) > SAME) return true;
    // Its place counts, and not how it is written: the wall may start elsewhere, or have been cut.
    const settings = ({ wall: _wall, at: _at, ...others }: Opening) => JSON.stringify(Object.entries(others).toSorted(([a], [b]) => a.localeCompare(b)));
    return settings(was) !== settings(opening);
  };
  return {
    walls: [...after.walls.values()].filter(isOther).map(({ id }) => id),
    openings: [...after.openings.values()].filter(isOtherOpening).map(({ id }) => id),
  };
}

function placeOf(plan: Plan, { wall: id, at }: Opening): Point {
  const wall = wallOf(plan, id);
  return add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), at));
}
