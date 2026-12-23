// Archi on a plan of 50 walls, for speed.spec.ts. Only served to the tests.
import { createRoot } from "react-dom/client";
import { Session, type Plan } from "../../src/core";
import { Editor } from "../../src/editor/store";
import { App } from "../../src/ui/App";
import { BOTTOM, LEFT, RIGHT, TOP, rectangle, withWall } from "../core/build";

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

const root = document.getElementById("root");
if (root) createRoot(root).render(<App editor={new Editor(new Session(fiftyWalls()))} />);
