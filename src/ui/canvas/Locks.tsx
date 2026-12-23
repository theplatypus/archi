// A padlock on every locked wall. The one that prevents an edit lights up.
import { type Plan, type Point, type Wall, add, directionOf, endsOf, reach, rightOf, scale } from "../../core";
import { type View, toScreen } from "../../editor/view";

export function Locks({ plan, view, lit }: { plan: Plan; view: View; lit: string | undefined }) {
  return [...plan.walls.values()]
    .filter((wall) => wall.locked)
    .map((wall) => {
      const { x, y } = toScreen(view, middleOf(plan, wall));
      return (
        <g key={wall.id} className={wall.id === lit ? "lock lit" : "lock"} transform={`translate(${x} ${y})`}>
          <title>Locked wall</title>
          <circle r={10} />
          <path d="M-3.5-.5v-2a3.5 3.5 0 0 1 7 0v2M-5-.5h10v6h-10z" />
        </g>
      );
    });
}

function middleOf(plan: Plan, wall: Wall): Point {
  const { left, right } = reach(wall);
  const [start, end] = endsOf(plan, wall);
  return add(scale(add(start, end), 0.5), scale(rightOf(directionOf(plan, wall)), (right - left) / 2));
}
