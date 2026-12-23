// Actions on the selected walls, next to the first of them.
import { Toolbar } from "radix-ui";
import { type Plan, type Point, add, computed, directionOf, distance, endsOf, rightOf, scale, subtract, wallOf } from "../../core";
import { type Size, type View, toScreen } from "../../editor/view";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";

export function WallToolbar() {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const [first] = useEditorState((state) => state.selection);
  const isIdle = useEditorState((state) => state.mode.kind === "idle");
  if (first === undefined || !isIdle) return null;
  const { x, y } = placeBy(plan, first, view, size);
  return (
    <Toolbar.Root className="card wall-toolbar" aria-label="Selected wall" style={{ left: x, top: y }}>
      <Toolbar.Button className="tool" aria-label="Split this wall" title="Split this wall" onClick={() => editor.startSplitting()}>
        <Icon name="split" />
      </Toolbar.Button>
    </Toolbar.Root>
  );
}

const WIDTH = 46;
const HEIGHT = 44;
/** Far enough from the wall to leave its size readable. */
const AWAY = 38;
const LONG = 240;
const EDGE = { left: 106, top: 70, right: 12, bottom: 72 };

/** Beside the middle of the wall, on its inside. By a long upright wall, higher up, to keep off the room's name. */
function placeBy(plan: Plan, id: string, view: View, window: Size): Point {
  const wall = wallOf(plan, id);
  const [start, end] = endsOf(plan, wall);
  const direction = directionOf(plan, wall);
  const isUpright = Math.abs(direction.y) > Math.abs(direction.x);
  const isInsideOnLeft = computed(plan).rooms.some(({ faces }) => faces.some((face) => face.wall === id && face.side === "left"));
  const isInsideOnRight = computed(plan).rooms.some(({ faces }) => faces.some((face) => face.wall === id && face.side === "right"));
  const inwards = scale(rightOf(direction), isInsideOnLeft && !isInsideOnRight ? -1 : 1);

  const [top, bottom] = start.y < end.y ? [start, end] : [end, start];
  const part = isUpright && distance(start, end) * view.scale > LONG ? 0.24 : 0.5;
  const reach = wall.reference === "middle" ? (wall.thickness / 2) * view.scale : 0;
  const at = add(toScreen(view, add(top, scale(subtract(bottom, top), part))), scale(inwards, AWAY + reach));
  const x = isUpright ? at.x - (inwards.x > 0 ? 0 : WIDTH) : at.x - WIDTH / 2;
  const y = isUpright ? at.y - HEIGHT / 2 : at.y - (inwards.y > 0 ? 0 : HEIGHT);
  return {
    x: Math.max(EDGE.left, Math.min(window.width - WIDTH - EDGE.right, x)),
    y: Math.max(EDGE.top, Math.min(window.height - HEIGHT - EDGE.bottom, y)),
  };
}
