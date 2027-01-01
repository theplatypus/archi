// What is seen of the floors above and below, under the shown one: a whole floor faded, and outside walls that don't line up. Nothing here
// reacts to the pointer. See "Shown on the plan" in contracts/editor.md of several levels.
import { memo } from "react";
import { type Plan, type Point, add, computed, distance, scale } from "../../core";
import { type Apart, type OtherFloor, gapsOf, sayGap, seenBeside } from "../../editor/floors";
import { type View, toScreen } from "../../editor/view";
import { FadedOpenings } from "./Openings";
import { SizeLine } from "./Sizes";
import { pathOf } from "./Walls";

interface OtherFloorsProps {
  /** What is drawn of the shown floor, also during a gesture. */
  readonly plan: Plan;
  readonly others: readonly OtherFloor[];
}

/** Drawn in millimetres like walls. */
export const OtherFloors = memo(function OtherFloors({ plan, others }: OtherFloorsProps) {
  return others.map((other) => {
    const { inside, apart, openings } = seenBeside(plan, other);
    return (
      <g key={other.floor.id} className="other-floor">
        <Faded d={[...inside, ...apart.map(({ outline }) => outline)].map(pathOf).join("")} />
        {openings.length > 0 && <FadedOpenings plan={other.floor.plan} ids={openings.join(" ")} />}
      </g>
    );
  });
});

/** All the edges first, so that no line shows where two walls meet. */
const Faded = memo(function Faded({ d }: { d: string }) {
  if (d === "") return null;
  return (
    <>
      <path className="faded-edge" d={d} />
      <path className="faded-wall" d={d} />
    </>
  );
});

const LETTER = 6.1;
const TAG_HEIGHT = 18;
/** Half of the space that the name of a room takes. */
const ROOM_NAME = { x: 45, y: 30 };
/** Where a name goes along its wall, the best place first. */
const SPOTS = [0.22, 0.12, 0.35, 0.78, 0.88, 0.5];

/** The names of the floors on those walls. Floors with a wall at the same place share one. */
export function FloorTags({ plan, others, view }: OtherFloorsProps & { view: View }) {
  const tags = new Map<string, { readonly part: Apart; readonly names: string[] }>();
  for (const other of others) {
    for (const part of seenBeside(plan, other).apart) {
      const key = part.outline.map(({ x, y }) => `${Math.round(x)} ${Math.round(y)}`).join();
      const tag = tags.get(key);
      if (tag) tag.names.push(other.name);
      else tags.set(key, { part, names: [other.name] });
    }
  }
  if (tags.size === 0) return null;
  const rooms = computed(plan).rooms.map(({ labelAt }) => toScreen(view, labelAt));
  return [...tags].map(([key, { part, names }]) => <FloorTag key={key} part={part} text={names.join(" and ")} rooms={rooms} view={view} />);
}

function FloorTag({ part, text, rooms, view }: { part: Apart; text: string; rooms: readonly Point[]; view: View }) {
  const [from, to, innerTo, innerFrom] = part.outline;
  if (!from || !to || !innerTo || !innerFrom) return null;
  const width = text.length * LETTER + 14;
  const length = distance(from, to) * view.scale;
  if (length < width) return null;
  const { direction } = part.face;
  const middle = (a: Point, b: Point) => scale(add(a, b), 0.5);
  const [start, end] = [middle(from, innerFrom), middle(to, innerTo)];
  const spot = (share: number) => toScreen(view, add(scale(start, 1 - share), scale(end, share)));
  const isClear = (at: Point) =>
    rooms.every(
      (room) =>
        Math.abs(room.x - at.x) > ROOM_NAME.x + (width / 2) * Math.abs(direction.x) || Math.abs(room.y - at.y) > ROOM_NAME.y + (width / 2) * Math.abs(direction.y),
    );
  const places = SPOTS.filter((share) => length * Math.min(share, 1 - share) > width / 2).map(spot);
  const { x, y } = places.find(isClear) ?? spot(0.5);
  let degrees = (Math.atan2(direction.y, direction.x) * 180) / Math.PI;
  // Never upside down.
  if (degrees > 90.01) degrees -= 180;
  if (degrees <= -89.99) degrees += 180;
  return (
    <g className="floor-tag" aria-hidden="true" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${degrees.toFixed(2)})`}>
      <rect x={-width / 2} y={-TAG_HEIGHT / 2} width={width} height={TAG_HEIGHT} rx={4} />
      <text>{text}</text>
    </g>
  );
}

/** What the toolbar of the wall refers to, so that the distances are said with it. */
export const FLOOR_GAPS = "floor-gaps";

/** How far the selected outside wall is from those of the other floors. */
export function FloorGaps({ plan, others, wall, view }: OtherFloorsProps & { wall: string; view: View }) {
  const gaps = gapsOf(plan, wall, others, 1 / view.scale);
  if (gaps.length === 0) return null;
  return (
    <g id={FLOOR_GAPS} role="img" aria-label={`${gaps.map(sayGap).join(". ")}.`}>
      {gaps.map((gap) => (
        <SizeLine key={gap.name} from={toScreen(view, gap.start)} to={toScreen(view, gap.end)} away={0} length={Math.abs(gap.away)} look="gap" />
      ))}
    </g>
  );
}
