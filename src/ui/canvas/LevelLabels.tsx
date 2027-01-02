// The height of each level, and the edge of the selected one. See rule 79 of design/README.md. A label keeps off names and furniture, and waits for the user
// to zoom in where it doesn't fit.
import { type KeyboardEvent, memo } from "react";
import { DEFAULT_ROOM_NAME, type Line, type PlacedLevel, type Plan, type Point, type Room, boxOf, contains, distance, distanceToSegment, formatHeight, formatLength, levelAt, levelsIn, linesOf, surrounds } from "../../core";
import type { ChosenStep } from "../../editor/steps";
import { type View, toScreen } from "../../editor/view";
import { useEditor } from "../useEditor";
import { halfOfName, hasName } from "./RoomLabel";
import { endOfGap, gapsShown } from "./StepMarks";
import { evenOdd } from "./Steps";

/** Pixels: of a letter, of the sign and the edges beside the text, and of the height. */
const LETTER = 6.8;
const BESIDE = 26;
const HEIGHT = 22;
/** Pixels from the line in the middle of a label to the edge of its level: the least, and when more is no better. */
const SPACE = { least: 13, enough: 36 };
/** Places that are tried from side to side, and from top to bottom. */
const PLACES = 16;
/** What being over furniture counts, as pixels of space. */
const OVER_PIECE = 30;
/** Half of the height of a name with its area, and of a label with a gap. */
const NAME_DOWN = 36;
/** From the line in the middle of a label to a distance of the selected step, which has its size on it. */
const OFF_DISTANCE = 24;

/** The place in the plan of the label under the pointer. Always in its level. */
export function levelLabelAt(target: EventTarget): Point | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-level-x]") : null;
  const { levelX, levelY } = element?.dataset ?? {};
  return levelX && levelY ? { x: Number(levelX), y: Number(levelY) } : undefined;
}

interface Label {
  readonly level: PlacedLevel;
  readonly text: string;
  readonly width: number;
  readonly at: Point | undefined;
}

/** What a place was worked out from. Its level is the key, by its outline, which stays the same object while nothing moves in the room. */
interface Known {
  readonly pieces: Plan["pieces"];
  readonly scale: number;
  readonly name: string;
  readonly at: Point | undefined;
}
const known = new WeakMap<PlacedLevel["outline"], Known>();

function labelsIn(plan: Plan, { scale }: View, distances: readonly Line[]): readonly Label[] {
  const levels = levelsIn(plan);
  const counts = new Map<Room, number>();
  for (const { room } of levels) counts.set(room, (counts.get(room) ?? 0) + 1);
  let boxes: readonly (readonly Point[])[] | undefined;
  return levels.flatMap((level) => {
    const text = `${formatHeight(level.height)} cm`;
    if (formatHeight(level.height) === "0" && counts.get(level.room) === 1) return [];
    const width = text.length * LETTER + BESIDE;
    const { room, outline } = level;
    const box = boundsOf(outline);
    const off = distances.filter(({ start, end }) => Math.min(start.x, end.x) < box.right && Math.max(start.x, end.x) > box.left && Math.min(start.y, end.y) < box.bottom && Math.max(start.y, end.y) > box.top);
    const name = `${text} ${off.map(({ start, end }) => `${start.x} ${start.y} ${end.x} ${end.y}`).join(" ")} ${hasName(room, scale) ? `${room.name ?? ""} ${room.labelAt.x} ${room.labelAt.y}` : ""}`;
    const before = known.get(outline);
    if (before?.pieces === plan.pieces && before.scale === scale && before.name === name) return [{ level, text, width, at: before.at }];
    boxes ??= [...plan.pieces.values()].map(boxOf);
    const at = placeFor(level, width, scale, boxes, off);
    known.set(outline, { pieces: plan.pieces, scale, name, at });
    return [{ level, text, width, at }];
  });
}

function boundsOf(points: readonly Point[]) {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** With the most space around it, near the middle, off the name of the room and the distances of the selected step, and off furniture if it can be. In millimetres. */
function placeFor({ outline, holes, room }: PlacedLevel, width: number, scale: number, boxes: readonly (readonly Point[])[], distances: readonly Line[]): Point | undefined {
  const { left, right, top, bottom } = boundsOf(outline);
  if ((right - left) * scale < width || (bottom - top) * scale < 2 * SPACE.least) return undefined;
  const edges = [outline, ...holes].flatMap((points) => linesOf({ points, closed: true }));
  const name = hasName(room, scale) ? { at: room.labelAt, half: halfOfName(room, scale) } : undefined;
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const near = boxes.filter((box) => box.some(({ x }) => x > left) && box.some(({ x }) => x < right) && box.some(({ y }) => y > top) && box.some(({ y }) => y < bottom));
  const half = width / 2 / scale;
  let best: Point | undefined;
  let most = -Infinity;
  for (let i = 1; i < PLACES; i++) {
    for (let j = 1; j < PLACES; j++) {
      const at = { x: left + ((right - left) * i) / PLACES, y: top + ((bottom - top) * j) / PLACES };
      if (name && Math.abs(at.x - name.at.x) < half + name.half / scale && Math.abs(at.y - name.at.y) < NAME_DOWN / scale) continue;
      if (!surrounds(outline, at) || holes.some((hole) => contains(hole, at))) continue;
      const along = [-1, 0, 1].map((side) => ({ x: at.x + side * (half - 8 / scale), y: at.y }));
      if (distances.some(({ start, end }) => along.some((p) => distanceToSegment(p, start, end) * scale < OFF_DISTANCE))) continue;
      const space = Math.min(...edges.map(({ start, end }) => Math.min(...along.map((p) => distanceToSegment(p, start, end))))) * scale;
      if (space < SPACE.least) continue;
      const isOver = near.some((box) => [-1, 0, 1].some((side) => [-1, 0, 1].some((down) => contains(box, { x: at.x + side * half, y: at.y + (down * HEIGHT) / 2 / scale }))));
      const score = Math.min(space, SPACE.enough) - (distance(at, middle) * scale) / 25 - (isOver ? OVER_PIECE : 0);
      if (score > most) [best, most] = [at, score];
    }
  }
  return best;
}

export const LevelLabels = memo(function LevelLabels({ plan, view, selected, step: held }: { plan: Plan; view: View; selected: Point | undefined; step: ChosenStep | undefined }) {
  const editor = useEditor();
  const chosen = selected && levelAt(plan, selected);
  const step = held && plan.steps.get(held.id);
  const distances = (held && step && gapsShown(plan, step, held, view)?.gaps.map((gap) => ({ start: gap.from, end: endOfGap(gap) }))) ?? [];
  const labels = plan.steps.size === 0 && plan.levels.length === 0 ? [] : labelsIn(plan, view, distances);
  const press = (event: KeyboardEvent, at: Point) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    editor.openLevel(at);
  };
  return (
    <>
      {chosen && <path className="level-edge" fillRule="evenodd" transform={`translate(${view.x} ${view.y}) scale(${view.scale})`} d={evenOdd(chosen)} />}
      {labels.map(({ level, text, width, at }, i) => {
        if (!at) return null;
        const { x, y } = toScreen(view, at);
        return (
          <g
            key={i}
            className={level === chosen ? "level selected" : "level"}
            role="button"
            tabIndex={0}
            aria-label={sayLevel(level)}
            data-level-x={at.x}
            data-level-y={at.y}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
            onKeyDown={(event) => press(event, at)}
          >
            <title>Click to change this height</title>
            <rect x={-width / 2} y={-HEIGHT / 2} width={width} height={HEIGHT} rx={6} />
            <path d={`M${-width / 2 + 7} -3h9l-4.5 6z`} />
            <text x={-width / 2 + 20}>{text}</text>
          </g>
        );
      })}
    </>
  );
});

/** As a screen reader says it: "Living room, 30 cm lower". */
function sayLevel({ room, height }: PlacedLevel): string {
  const by = formatLength(Math.abs(height));
  return `${room.name ?? DEFAULT_ROOM_NAME}, ${by === "0" ? "at the main height" : `${by} cm ${height > 0 ? "higher" : "lower"}`}`;
}
