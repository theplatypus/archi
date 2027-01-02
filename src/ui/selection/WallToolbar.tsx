// Actions on the selected walls, next to the first of them.
import { Toolbar } from "radix-ui";
import { type Plan, type Point, add, computed, directionOf, distance, endsOf, rightOf, scale, subtract, wallOf } from "../../core";
import { type Size, type View, toScreen } from "../../editor/view";
import { Icon } from "../Icon";
import { FLOOR_GAPS } from "../canvas/OtherFloors";
import { useEditor, useEditorState } from "../useEditor";
import { HEIGHT, keepInside } from "./place";
import { useLeftEdge } from "./useLeftEdge";
import { useSolidPlace } from "./useSolidPlace";

export function WallToolbar() {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const placeIt = useSolidPlace();
  const selection = useEditorState((state) => state.selection);
  const panel = useEditorState((state) => state.panel);
  const refused = useEditorState((state) => state.refused);
  const isShown = useEditorState(({ mode }) => mode.kind === "idle" || mode.kind === "thickness" || mode.kind === "floor-setting");
  const [first] = selection;
  if (first === undefined || !isShown) return null;
  const isLocked = selection.every((wall) => plan.walls.get(wall)?.locked);
  const place = placeIt(WIDTH, leftEdge, () => placeBy(plan, first, view, size, leftEdge));
  if (!place) return null;
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label="Selected wall" aria-describedby={FLOOR_GAPS} style={{ left: place.x, top: place.y }}>
      <Toolbar.Button
        className="tool"
        aria-label="Wall settings"
        title="Wall settings"
        aria-pressed={panel === "settings"}
        disabled={selection.length > 1}
        onClick={() => editor.toggleSettings()}
      >
        <Icon name="settings" />
      </Toolbar.Button>
      <Toolbar.Button className="tool" aria-label="Split this wall" title="Split this wall" onClick={() => editor.startSplitting()}>
        <Icon name="split" />
      </Toolbar.Button>
      <Lock isLocked={isLocked} onClick={() => editor.toggleLock()} />
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deleteWalls()}>
        <Icon name="delete" />
      </Toolbar.Button>
      <span className="refused-click" role="status">
        {refused && <span className="hint reason">{refused.reason}</span>}
      </span>
    </Toolbar.Root>
  );
}

/** The picture shows what the wall is now, and the name what a click does. */
function Lock({ isLocked, onClick }: { isLocked: boolean; onClick: () => void }) {
  const name = isLocked ? "Unlock" : "Lock in place";
  return (
    <Toolbar.Button className="tool" aria-label={name} title={name} onClick={onClick}>
      <Icon name={isLocked ? "lock" : "unlock"} />
    </Toolbar.Button>
  );
}

const WIDTH = 154;
/** Far enough from the wall to leave its size readable. */
const AWAY = 38;
const LONG = 240;

/** Beside the middle of the wall, on its inside. By a long upright wall, higher up, to keep off the room's name. */
function placeBy(plan: Plan, id: string, view: View, window: Size, leftEdge: number): Point {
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
  return keepInside({ x, y }, WIDTH, window, leftEdge);
}
