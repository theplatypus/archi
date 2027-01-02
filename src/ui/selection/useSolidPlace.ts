import type { Point } from "../../core";
import { topOfOpening, topOfPiece, topOfWall } from "../../editor/solid/places";
import { toScreen } from "../../editor/solid/viewpoint";
import { type EditorState, shownCeiling, shownPlan } from "../../editor/store";
import { cameraIn } from "../solid/picture";
import { arrowsIn } from "../solid/arrows-on-screen";
import { useEditor, useEditorState } from "../useEditor";
import { keepInside } from "./place";

/** Pixels above the tip of the arrow that goes up, and beside it when there is no room above. */
const PAST_TIP = { above: 50, beside: 24 };
const HIGHEST = 70;
/** Pixels between the top of what is selected and the top of its toolbar. */
const ABOVE = 76;
/** Closer to the eye than this, in millimetres, nothing is beside what is selected. */
const NEAREST = 100;

/** In 3D, where the toolbar of what is selected goes: above it. Nothing when that isn't in sight. */
function placeIn(state: EditorState, width: number, leftEdge: number, tip: Point | undefined): Point | undefined {
  const camera = cameraIn(state);
  const [plan, ceiling] = [shownPlan(state), shownCeiling(state)];
  const { selection, opening, piece } = state;
  const top =
    piece !== undefined && plan.pieces.has(piece)
      ? topOfPiece(plan, piece)
      : opening !== undefined && plan.openings.has(opening)
        ? topOfOpening(plan, ceiling, opening)
        : selection[0] !== undefined && plan.walls.has(selection[0])
          ? topOfWall(plan, ceiling, selection[0])
          : undefined;
  if (!camera || !top) return undefined;
  const { x, y, far } = toScreen(camera, top);
  if (far < NEAREST) return undefined;
  const above = { x: x - width / 2, y: tip ? tip.y - PAST_TIP.above : y - ABOVE };
  return keepInside(tip && above.y < HIGHEST ? { x: tip.x + PAST_TIP.beside, y: above.y } : above, width, state.size, leftEdge);
}

/** Where a toolbar of this width goes: as `onPlan` says on the plan, and above what is selected in 3D. */
export function useSolidPlace(): (width: number, leftEdge: number, onPlan: () => Point) => Point | undefined {
  const editor = useEditor();
  const state = useEditorState((all) => all);
  return (width, leftEdge, onPlan) => (state.shows === "plan" ? onPlan() : placeIn(state, width, leftEdge, arrowsIn(editor).find(({ axis }) => axis === "up")?.tip));
}
