// A large home: 50 walls and 30 openings. A second one also has 60 pieces of furniture.
import { type Home, type PieceKind, type Plan, type WindowType, computed, nearestPlaceFor } from "../../src/core";
import { BOTTOM, LEFT, RIGHT, TOP, homeWith, pieceOf, rectangle, withLevels, withOpening, withPiece, withStep, withWall } from "./build";

const partition = { kind: "partition", thickness: 70 } as const;

/** Five partitions from top to bottom, and 41 between them: 47 rooms. */
function fiftyWalls(): Plan {
  let plan = rectangle;
  const columns: string[] = [LEFT];
  for (let i = 1; i <= 5; i++) {
    plan = withWall(plan, `v${i}`, [i * 1_650, 0, TOP], [i * 1_650, 8_000, BOTTOM], partition);
    columns.push(`v${i}`);
  }
  columns.push(RIGHT);
  for (let i = 0; i < 41; i++) {
    const column = i % 6;
    const y = 900 + Math.floor(i / 6) * 1_000 + column * 20;
    const [from, to] = [columns[column] ?? LEFT, columns[column + 1] ?? RIGHT];
    plan = withWall(plan, `h${i}`, [column * 1_650, y, from], [column === 5 ? 10_000 : (column + 1) * 1_650, y, to], partition);
  }
  return plan;
}

const TYPES: readonly WindowType[] = ["single", "double", "sliding", "tilting", "fixed"];

/** One of each type, and a second single one. All that can tilt do, so that as much as possible is drawn. */
function withEveryType(plan: Plan): Plan {
  const openings = new Map(plan.openings);
  const windows = [...openings.values()].filter((opening) => opening.kind === "window");
  for (const [i, window] of windows.entries()) openings.set(window.id, { ...window, type: TYPES[i % TYPES.length] ?? "double", alsoTilts: true });
  return { ...plan, openings };
}

/** A door in each of the first 24 partitions between columns, and three windows in the top and bottom walls. */
function withThirtyOpenings(plan: Plan): Plan {
  let filled = plan;
  for (let i = 0; i < 24; i++) filled = withOpening(filled, `door${i}`, `h${i}`, 825, "door");
  for (const column of [0, 2, 4]) {
    // The bottom wall goes from right to left.
    for (const wall of [TOP, BOTTOM]) filled = withOpening(filled, `window${wall}${column}`, wall, (wall === TOP ? column : 5 - column) * 1_650 + 825 + (wall === TOP ? 0 : 100), "window", 900);
  }
  return filled;
}

export const large = withEveryType(withThirtyOpenings(fiftyWalls()));

const SMALL: readonly PieceKind[] = ["bedside-table", "chair", "base-cabinet", "wall-cabinet", "office-chair", "bookcase"];

/** In each room a piece or two, at the back or on the side, and some at an angle. */
function withSixtyPieces(plan: Plan): Plan {
  const { rooms } = computed(plan);
  let furnished = plan;
  for (let i = 0; i < 60; i++) {
    const room = rooms[i % rooms.length];
    const kind = SMALL[i % SMALL.length];
    if (!room || !kind) throw new Error("A room or a kind is missing.");
    const wanted = { x: room.labelAt.x + (i % 3) * 300 - 300, y: room.labelAt.y - 300 + Math.floor(i / rooms.length) * 200 };
    const next = withPiece(furnished, `f${i + 1}`, wanted.x, wanted.y, { kind, angle: i % 4 === 0 ? 20 : (i % 4) * 90 });
    const place = nearestPlaceFor(next, pieceOf(next, `f${i + 1}`), wanted, { inRoom: true });
    if (!place) throw new Error(`There is no place for piece ${i + 1}.`);
    furnished = { ...next, pieces: new Map(next.pieces).set(`f${i + 1}`, { ...pieceOf(next, `f${i + 1}`), ...place }) };
  }
  return furnished;
}

export const furnished = withSixtyPieces(large);

/** With ten steps, each across a room, between heights from -30 to +45 cm. */
export function withTenSteps(plan: Plan): Plan {
  let stepped = plan;
  for (let i = 0; i < 10; i++) {
    const column = i % 6;
    const y = 1_400 + Math.floor(i / 6) * 2_000 + column * 20;
    const [from, to] = [column === 0 ? LEFT : `v${column}`, column === 5 ? RIGHT : `v${column + 1}`];
    stepped = withStep(stepped, `t${i + 1}`, [[column * 1_650, y], [column === 5 ? 10_000 : (column + 1) * 1_650, y]], from, to);
  }
  const heights = [-300, -150, 150, 300, 450];
  return withLevels(stepped, ...[...stepped.steps.values()].map(({ points: [a, b] }, i) => [((a?.x ?? 0) + (b?.x ?? 0)) / 2, (a?.y ?? 0) + 30, heights[i % heights.length] ?? 0] as const));
}

/** Every wall, opening and piece further to the right, so that no wall of this floor lines up with another one. */
function aside(plan: Plan, by: number): Plan {
  const corners = new Map([...plan.corners].map(([id, corner]) => [id, { ...corner, x: corner.x + by }]));
  const pieces = new Map([...plan.pieces].map(([id, piece]) => [id, { ...piece, x: piece.x + by }]));
  return { ...plan, corners, pieces };
}

/** Five of these floors, each 30 cm beside the one below, so that as much as possible is drawn. The second one is the ground floor. */
export const fiveFloors: Home = homeWith([0, 1, 2, 3, 4].map((i) => aside(furnished, i * 300)), { ground: "s2" });
