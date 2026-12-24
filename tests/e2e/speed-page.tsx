// Archi on a plan of 50 walls and 30 openings, for speed.spec.ts. Only served to the tests.
import { createRoot } from "react-dom/client";
import { Session, type Plan } from "../../src/core";
import { Editor } from "../../src/editor/store";
import { App } from "../../src/ui/App";
import { BOTTOM, LEFT, RIGHT, TOP, rectangle, withOpening, withWall } from "../core/build";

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

const root = document.getElementById("root");
if (root) createRoot(root).render(<App editor={new Editor(new Session(withThirtyOpenings(fiftyWalls())))} />);
