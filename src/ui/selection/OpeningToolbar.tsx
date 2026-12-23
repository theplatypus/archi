// Actions on the selected door, window or plain opening, next to it.
import { Toolbar } from "radix-ui";
import { type Opening, type Plan, type Point, add, scale } from "../../core";
import { type Side, placesOn, sizesSide } from "../../editor/openings";
import { type Size, type View, toScreen } from "../../editor/view";
import { marksEnd } from "../canvas/OpeningMarks";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { HEIGHT, keepInside } from "./place";
import { useLeftEdge } from "./useLeftEdge";

const NAMES = { door: "door", window: "window", plain: "opening" } as const;

export function OpeningToolbar() {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const opening = useEditorState((state) => state.plan.openings.get(state.opening ?? ""));
  const isIdle = useEditorState(({ mode }) => mode.kind === "idle");
  if (!opening || !isIdle) return null;
  const { x, y } = placeBy(plan, opening, view, size, leftEdge);
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label={`Selected ${NAMES[opening.kind]}`} style={{ left: x, top: y }}>
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deleteOpening()}>
        <Icon name="delete" />
      </Toolbar.Button>
    </Toolbar.Root>
  );
}

/** One button and the edges. */
const WIDTH = 44;
const PAST_SIZES = 10;
/** From a wall whose own sizes are on that side. */
const AWAY = 42;
const PAST_SWING = 14;
/** Pixels the window can push it before the other side of the wall is better. */
const PUSHED = 4;

/** Past the swing of a door, otherwise beside the sizes. Where the window ends too soon, on the other side of the wall. */
function placeBy(plan: Plan, opening: Opening, view: View, window: Size, leftEdge: number): Point {
  const { on, faces, direction, across } = placesOn(plan, opening.wall);
  const isUpright = Math.abs(direction.y) > Math.abs(direction.x);
  const spot = (side: Side, away: number) => {
    const outwards = scale(across, side === "right" ? 1 : -1);
    const at = add(toScreen(view, on(opening.at, faces[side])), scale(outwards, away));
    const wanted = isUpright
      ? { x: at.x - (outwards.x > 0 ? 0 : WIDTH), y: at.y - HEIGHT / 2 }
      : { x: at.x - WIDTH / 2, y: at.y - (outwards.y > 0 ? 0 : HEIGHT) };
    const place = keepInside(wanted, WIDTH, window, leftEdge);
    return { place, pushed: isUpright ? Math.abs(place.x - wanted.x) : Math.abs(place.y - wanted.y) };
  };
  const sizes = sizesSide(plan, opening);
  const away = marksEnd(plan, opening, view) + PAST_SIZES;
  const other = sizes === "right" ? "left" : "right";
  const [first, second] =
    opening.kind === "door"
      ? [spot(other, opening.width * view.scale + PAST_SWING), spot(sizes, away)]
      : [spot(sizes, away), spot(other, AWAY)];
  return first.pushed > PUSHED && second.pushed < first.pushed ? second.place : first.place;
}
