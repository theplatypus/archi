// Points out what an assistant has just changed, over the walls, the openings, the furniture, the steps and the levels.
import { type Plan, boxOf, computed, edgesOf, levelAt } from "../../core";
import type { News } from "../../editor/changes";
import { placesOn } from "../../editor/openings";
import { evenOdd } from "./Steps";
import { pathOf } from "./Walls";

/** Drawn in millimetres, like them. Another change starts the fading again, and moving the view doesn't. */
export function Fresh({ plan, news: { id: change, walls, openings, pieces, steps, levels } }: { plan: Plan; news: News }) {
  const outlines = [
    ...walls.map((id) => ({ id, points: computed(plan).walls.get(id)?.points })),
    ...openings.map((id) => ({ id, points: outlineOf(plan, id) })),
    ...pieces.map((id) => ({ id, points: boxFor(plan, id) })),
  ];
  const paths = [
    ...outlines.map(({ id, points }) => ({ id, d: points && pathOf(points) })),
    ...steps.map((id) => ({ id, d: lineOf(plan, id) })),
    // They may be gone since, as anything else.
    ...levels.map((inside, i) => {
      const level = levelAt(plan, inside);
      return { id: `level ${i}`, d: level && evenOdd(level) };
    }),
  ];
  return paths.map(({ id, d }) => d && <path key={`${change} ${id}`} className="fresh" d={d} />);
}

function lineOf(plan: Plan, id: string) {
  const step = plan.steps.get(id);
  return step && `M${step.points.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}${step.closed ? "Z" : ""}`;
}

function boxFor(plan: Plan, id: string) {
  const piece = plan.pieces.get(id);
  return piece && boxOf(piece);
}

function outlineOf(plan: Plan, id: string) {
  const opening = plan.openings.get(id);
  if (!opening) return;
  const { on, faces } = placesOn(plan, opening.wall);
  const { from, to } = edgesOf(opening);
  return [on(from, faces.left), on(to, faces.left), on(to, faces.right), on(from, faces.right)];
}
