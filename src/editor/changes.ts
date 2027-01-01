// What a change has altered on the plan, to point it out to the user. See "News" in data-model.md of the MCP server.
import { type Opening, type Piece, type Plan, type Point, type Step, type Wall, add, cornerOf, cross, directionOf, distance, endsOf, scale, subtract, wallOf } from "../core";

/** What an assistant has just done, or which floor the user has deleted, shown for a moment. */
export interface News {
  /** Another one for each, so that each one is shown from its beginning. */
  readonly id: number;
  readonly message: string;
  /** The walls, openings and pieces of furniture to highlight. */
  readonly walls: readonly string[];
  readonly openings: readonly string[];
  readonly pieces: readonly string[];
  /** The step that it offers to undo. The message goes when another step is the latest one. */
  readonly undoes?: Step;
}

/** Millimetres. */
const SAME = 0.01;

/** Walls, openings and pieces that are new or different, also those that a wall has moved aside. Not walls that only got longer or shorter, which follow others. */
export function changesBetween(before: Plan, after: Plan): Pick<News, "walls" | "openings" | "pieces"> {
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
    const settings = ({ wall: _wall, at: _at, ...others }: Opening) => written(others);
    return settings(was) !== settings(opening);
  };
  const isOtherPiece = (piece: Piece) => {
    const was = before.pieces.get(piece.id);
    if (!was || distance(was, piece) > SAME) return true;
    const settings = ({ x: _x, y: _y, ...others }: Piece) => written(others);
    return settings(was) !== settings(piece);
  };
  return {
    walls: [...after.walls.values()].filter(isOther).map(({ id }) => id),
    openings: [...after.openings.values()].filter(isOtherOpening).map(({ id }) => id),
    pieces: [...after.pieces.values()].filter(isOtherPiece).map(({ id }) => id),
  };
}

/** The same for the same values, in whatever order they are. */
const written = (values: object) => JSON.stringify(Object.entries(values).toSorted(([a], [b]) => a.localeCompare(b)));

function placeOf(plan: Plan, { wall: id, at }: Opening): Point {
  const wall = wallOf(plan, id);
  return add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), at));
}
