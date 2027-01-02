// What a change has altered on the plan, to point it out to the user. See "News" in data-model.md of the MCP server.
import { type FloorStep, type Opening, type Piece, type PlacedLevel, type Plan, type Point, type Step, type Wall, add, cornerOf, cross, directionOf, distance, endsOf, levelAt, levelsIn, scale, subtract, wallOf } from "../core";

/** What an assistant has just done, or which floor the user has deleted, shown for a moment. */
export interface News {
  /** Another one for each, so that each one is shown from its beginning. */
  readonly id: number;
  readonly message: string;
  /** The walls, openings, pieces of furniture and steps to highlight, and a point in each level. */
  readonly walls: readonly string[];
  readonly openings: readonly string[];
  readonly pieces: readonly string[];
  readonly steps: readonly string[];
  readonly levels: readonly Point[];
  /** The step that it offers to undo. The message goes when another step is the latest one. */
  readonly undoes?: Step;
}

export type Marks = Pick<News, "walls" | "openings" | "pieces" | "steps" | "levels">;

export const NO_MARKS: Marks = { walls: [], openings: [], pieces: [], steps: [], levels: [] };

/** Millimetres. */
const SAME = 0.01;

/**
 * What is new or different, also pieces that a wall has moved aside. Not walls and steps that only got longer or shorter, which follow others, and nothing that
 * went up or down with its level, which says enough.
 */
export function changesBetween(before: Plan, after: Plan): Marks {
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
    steps: [...after.steps.values()].filter((step) => isOtherStep(before.steps.get(step.id), step)).map(({ id }) => id),
    levels: changedLevels(before, after),
  };
}

/** An attached end that only went along its line follows its wall. */
function isOtherStep(was: FloorStep | undefined, { points, closed }: FloorStep): boolean {
  if (!was || was.closed !== closed || was.points.length !== points.length) return true;
  return points.some((point, i) => {
    const [old, next] = [was.points[i], was.points[i === 0 ? 1 : i - 1]];
    if (!old || !next || distance(point, old) <= SAME) return false;
    const isEnd = !closed && (i === 0 || i === points.length - 1);
    return !isEnd || Math.abs(cross(subtract(point, old), subtract(next, old))) > SAME * distance(next, old);
  });
}

/** Levels in which a part of the floor has another height or ceiling than before. */
function changedLevels(before: Plan, after: Plan): Point[] {
  if (before.levels.length === 0 && after.levels.length === 0) return [];
  const isOther = (was: PlacedLevel | undefined, now: PlacedLevel) => Math.abs((was?.height ?? 0) - now.height) > SAME || was?.ceiling !== now.ceiling;
  // Both ways, because a step that is gone leaves one level of two.
  const moved = levelsIn(before).flatMap((was) => {
    const now = levelAt(after, was.inside);
    return now && isOther(was, now) ? [now] : [];
  });
  return levelsIn(after).filter((now) => moved.includes(now) || isOther(levelAt(before, now.inside), now)).map(({ inside }) => inside);
}

/** The same for the same values, in whatever order they are. */
const written = (values: object) => JSON.stringify(Object.entries(values).toSorted(([a], [b]) => a.localeCompare(b)));

function placeOf(plan: Plan, { wall: id, at }: Opening): Point {
  const wall = wallOf(plan, id);
  return add(cornerOf(plan, wall.start), scale(directionOf(plan, wall), at));
}
