// Actions on the selected door, window or plain opening, next to it.
import { Toolbar } from "radix-ui";
import { directionOf, wallOf, waysOf } from "../../core";
import { Icon, type IconName } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { HEIGHT, besideOpening } from "./place";
import { useLeftEdge } from "./useLeftEdge";
import { useSolidPlace } from "./useSolidPlace";

const NAMES = { door: "Door", window: "Window", plain: "Opening" } as const;

interface Action {
  readonly name: string;
  readonly icon: IconName;
  readonly run: () => void;
}

export function OpeningToolbar() {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const placeIt = useSolidPlace();
  const panel = useEditorState((state) => state.panel);
  const opening = useEditorState((state) => state.plan.openings.get(state.opening ?? ""));
  const isShown = useEditorState(({ mode }) => mode.kind === "idle" || mode.kind === "opening-setting" || mode.kind === "floor-setting");
  if (!opening || !isShown) return null;

  const { x, y } = directionOf(plan, wallOf(plan, opening.wall));
  const [along, across] = Math.abs(y) > Math.abs(x) ? (["flip-upright", "flip-level"] as const) : (["flip-level", "flip-upright"] as const);
  const flips: Action[] = [];
  const ways = waysOf(opening);
  const slides = opening.kind !== "plain" && opening.type === "sliding";
  if (ways.hinges) flips.push({ name: slides ? "Slide the other way" : "Hinges on the other side", icon: along, run: () => editor.flipHinges() });
  if (ways.opensTo) {
    // A sliding window stays in the wall.
    const name = slides && opening.kind === "door" ? "Put it on the other side" : "Open to the other side";
    flips.push({ name, icon: across, run: () => editor.flipSide() });
  }
  const width = (flips.length + 2) * BUTTON + EDGES;
  const place = placeIt(width, leftEdge, () => besideOpening(plan, opening, view, size, leftEdge, { along: opening.at, width, height: HEIGHT }));
  if (!place) return null;
  const kind = NAMES[opening.kind];
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label={`Selected ${kind.toLowerCase()}`} style={{ left: place.x, top: place.y }}>
      <Toolbar.Button
        className="tool"
        aria-label={`${kind} settings`}
        title={`${kind} settings`}
        aria-pressed={panel === "settings"}
        onClick={() => editor.toggleSettings()}
      >
        <Icon name="settings" />
      </Toolbar.Button>
      {flips.map(({ name, icon, run }) => (
        <Toolbar.Button key={icon} className="tool" aria-label={name} title={name} onClick={run}>
          <Icon name={icon} />
        </Toolbar.Button>
      ))}
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deleteOpening()}>
        <Icon name="delete" />
      </Toolbar.Button>
    </Toolbar.Root>
  );
}

/** Pixels, as in theme.css. */
const BUTTON = 36;
const EDGES = 8;
