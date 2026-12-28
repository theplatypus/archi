// Points out what an assistant has just changed, over the walls, the openings and the furniture.
import { type Plan, boxOf, computed, edgesOf } from "../../core";
import type { News } from "../../editor/changes";
import { placesOn } from "../../editor/openings";
import { pathOf } from "./Walls";

/** Drawn in millimetres, like them. Another change starts the fading again, and moving the view doesn't. */
export function Fresh({ plan, news: { id: change, walls, openings, pieces } }: { plan: Plan; news: News }) {
  const outlines = [
    ...walls.map((id) => ({ id, points: computed(plan).walls.get(id)?.points })),
    ...openings.map((id) => ({ id, points: outlineOf(plan, id) })),
    ...pieces.map((id) => ({ id, points: boxFor(plan, id) })),
  ];
  return outlines.map(({ id, points }) => points && <path key={`${change} ${id}`} className="fresh" d={pathOf(points)} />);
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
