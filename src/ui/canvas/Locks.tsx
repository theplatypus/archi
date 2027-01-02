// A padlock on every locked wall. The one that prevents an edit lights up.
import { type Plan, type Point, type Wall, add, directionOf, distance, endsOf, nearestPlace, reach, rightOf, scale } from "../../core";
import { type View, toScreen } from "../../editor/view";

export function Locks({ plan, view, lit }: { plan: Plan; view: View; lit: string | undefined }) {
  return [...plan.walls.values()]
    .filter((wall) => wall.locked)
    .map((wall) => {
      const { x, y } = toScreen(view, placeOf(plan, wall, view));
      return <Padlock key={wall.id} at={{ x, y }} isLit={wall.id === lit} />;
    });
}

export function Padlock({ at: { x, y }, isLit }: { at: Point; isLit: boolean }) {
  return (
    <g className={isLit ? "lock lit" : "lock"} transform={`translate(${x} ${y})`}>
      <title>Locked wall</title>
      <circle r={10} />
      <path d="M-3.5-.5v-2a3.5 3.5 0 0 1 7 0v2M-5-.5h10v6h-10z" />
    </g>
  );
}

/** In pixels along the wall, with some space around. The first also leaves the handles of an opening free. */
const WIDTHS = [40, 24];

/** The free place nearest to the middle of the wall, or its middle when there is none. */
function placeOf(plan: Plan, wall: Wall, view: View): Point {
  const { left, right } = reach(wall);
  const [start, end] = endsOf(plan, wall);
  const direction = directionOf(plan, wall);
  const half = distance(start, end) / 2;
  let at = half;
  for (const width of WIDTHS) {
    const place = nearestPlace(plan, wall.id, width / view.scale, half);
    if (!place) continue;
    ({ at } = place);
    break;
  }
  return add(add(start, scale(direction, at)), scale(rightOf(direction), (right - left) / 2));
}
