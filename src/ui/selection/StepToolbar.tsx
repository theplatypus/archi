// The action on the selected step, next to it. A step has no lock and no settings.
import { Toolbar } from "radix-ui";
import { type Plan, type Point, formatLength, linesOf, rightOf } from "../../core";
import { type ChosenStep, lowerSideOf } from "../../editor/steps";
import { toScreen } from "../../editor/view";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";
import { keepInside } from "./place";
import { useLeftEdge } from "./useLeftEdge";

/** Pixels, as in theme.css. */
const WIDTH = 44;
const AWAY = 16;
/** Along the line, off its sizes, which are elsewhere. */
const ALONG = { open: 0.25, closed: 0.75 };

export function StepToolbar() {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const chosen = useEditorState((state) => state.step);
  const view = useEditorState((state) => state.view);
  const size = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();
  const refused = useEditorState((state) => state.refused);
  const isShown = useEditorState(({ mode, shows }) => shows === "plan" && (mode.kind === "idle" || mode.kind === "floor-setting"));
  const step = plan.steps.get(chosen?.id ?? "");
  const line = step && linesOf(step)[chosen?.line ?? 0];
  if (!chosen || !line || !isShown) return null;
  const [start, end] = [toScreen(view, line.start), toScreen(view, line.end)];
  const along = ALONG[step.closed ? "closed" : "open"];
  const at = { x: start.x + (end.x - start.x) * along, y: start.y + (end.y - start.y) * along };
  const isUpright = Math.abs(end.y - start.y) > Math.abs(end.x - start.x);
  // Outside a platform, whose sizes and height are inside.
  const middle = toScreen(view, { x: average(step.points.map((point) => point.x)), y: average(step.points.map((point) => point.y)) });
  const isBefore = step.closed && (isUpright ? at.x < middle.x : at.y < middle.y);
  const away = isBefore ? -AWAY - WIDTH : AWAY;
  const wanted = isUpright ? { x: at.x + away, y: at.y - WIDTH / 2 } : { x: at.x - WIDTH / 2, y: at.y + away };
  const { x, y } = keepInside(wanted, WIDTH, size, leftEdge);
  return (
    <Toolbar.Root className="card selection-toolbar" aria-label={sayStep(plan, chosen)} style={{ left: x, top: y }}>
      <Toolbar.Button className="tool danger" aria-label="Delete" title="Delete" onClick={() => editor.deleteStep()}>
        <Icon name="delete" />
      </Toolbar.Button>
      <span className="refused-click" role="status">
        {refused && <span className="hint reason">{refused.reason}</span>}
      </span>
    </Toolbar.Root>
  );
}

const average = (numbers: readonly number[]) => numbers.reduce((sum, each) => sum + each, 0) / numbers.length;

const sideOn = ({ x, y }: Point) => (Math.abs(x) > Math.abs(y) ? (x > 0 ? "on the right" : "on the left") : y > 0 ? "at the bottom" : "at the top");

/** As a screen reader says it: "Selected step, 15 cm lower on the left". */
function sayStep(plan: Plan, { id, line }: ChosenStep): string {
  const step = plan.steps.get(id);
  const lower = step && lowerSideOf(plan, step, line);
  if (!lower) return "Selected step, the same height on both sides";
  const right = rightOf(lower.direction);
  return `Selected step, ${formatLength(lower.by)} cm lower ${sideOn(lower.side === "right" ? right : { x: -right.x, y: -right.y })}`;
}
