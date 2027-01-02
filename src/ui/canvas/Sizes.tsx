// The size of every wall face, next to it, inside and outside. Clicking one opens its field.
import { type Face, type Plan, type Point, add, computed, distance, dot, formatLength, rightOf, scale, subtract, unit } from "../../core";
import type { SizeName } from "../../editor/modes";
import { type View, toScreen } from "../../editor/view";

interface Size {
  readonly face: Face;
  readonly away: number;
}

export const AWAY = { inside: 18, outside: 22 };

/** Leaves out what would be read twice: both sides of a wall that stands free, and equal opposite sides of a room. */
function sizesOf(plan: Plan, selection: readonly string[], all: boolean, replaced: Face | undefined): Size[] {
  const { rooms, outside } = computed(plan);
  const shown = (faces: readonly Face[]) => faces.filter((face) => face !== replaced);
  const isSelected = (face: Face) => selection.includes(face.wall);
  const isSecondSide = (face: Face, faces: readonly Face[]) =>
    face.side === "left" && faces.some((other) => other.wall === face.wall && other.side === "right");
  const hasEqualOpposite = (face: Face, faces: readonly Face[]) => {
    const { x, y } = face.direction;
    const givesWay = Math.abs(x) > 0.7 ? x > 0 : y < 0;
    return (
      givesWay &&
      faces.some(
        (other) =>
          !isSelected(other) &&
          formatLength(other.length) === formatLength(face.length) &&
          dot(other.direction, face.direction) < -0.999,
      )
    );
  };
  const sizes = [
    ...rooms.map((room) => shown(room.faces)).flatMap((faces) =>
      faces
        .filter((face) => !isSecondSide(face, faces) && (isSelected(face) || !hasEqualOpposite(face, faces)))
        .map((face) => ({ face, away: AWAY.inside })),
    ),
    ...outside.map(shown).flatMap((faces) =>
      faces.filter((face) => !isSecondSide(face, faces)).map((face) => ({ face, away: AWAY.outside })),
    ),
  ];
  return all ? sizes : sizes.filter(({ face }) => isSelected(face));
}

/** Attributes for an element that opens the field of a size. */
const sizeAttributes = ({ wall, side, from, to }: SizeName) => ({
  "data-size": wall,
  "data-side": side,
  "data-from": from,
  "data-to": to,
});

export function sizeAt(target: EventTarget): SizeName | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-size]") : null;
  const { size: wall, side, from, to } = element?.dataset ?? {};
  return wall && from && to && (side === "left" || side === "right") ? { wall, side, from, to } : undefined;
}

interface SizesProps {
  readonly plan: Plan;
  readonly view: View;
  readonly selection: readonly string[];
  /** Without it, only the sizes of selected walls. */
  readonly all: boolean;
  /** A wall whose sizes are shown in another way. */
  readonly except?: string | undefined;
  /** The one that the sizes of an opening take the place of. */
  readonly replaced?: Face | undefined;
}

export function Sizes({ plan, view, selection, all, except, replaced }: SizesProps) {
  const sizes = sizesOf(plan, selection, all, replaced).filter(({ face }) => face.wall !== except);
  return sizes.map(({ face, away }) => (
    <SizeLine
      key={[face.wall, face.side, face.from, face.to, away].join(" ")}
      from={toScreen(view, face.start)}
      to={toScreen(view, face.end)}
      away={away}
      attributes={sizeAttributes(face)}
      length={face.length}
      look={selection.includes(face.wall) ? "selected" : "plain"}
    />
  ));
}

interface SizeLineProps {
  readonly from: Point;
  readonly to: Point;
  /** Pixels between the wall and the line. */
  readonly away: number;
  /** What a click finds. Without them, it can't be clicked. */
  readonly attributes?: Readonly<Record<`data-${string}`, string>>;
  readonly length: number;
  /** `chip` stands out on a coloured background, and `gap` on a white one. */
  readonly look: "plain" | "selected" | "chip" | "gap";
  /** Pixels to move the label along the line and away from the wall. */
  readonly labelOff?: Point;
}

const TICK = 4;
const write = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

export function SizeLine({ from, to, away, attributes, length, look, labelOff }: SizeLineProps) {
  const space = distance(from, to);
  const text = formatLength(length);
  const half = (text.length * 7.6 + 34) / 2;
  const isTight = space <= half * 2 + 8;
  // A small distance to another floor is hard to see, so it is always said.
  if ((space < 3 && look !== "gap") || (look === "plain" && space < half * 2 - 12)) return null;

  const direction = unit(subtract(to, from));
  const right = rightOf(direction);
  const [start, end] = [add(from, scale(right, away)), add(to, scale(right, away))];
  const middle = scale(add(start, end), 0.5);
  const tick = (at: Point) => `M${write(add(at, scale(right, -TICK)))}L${write(add(at, scale(right, TICK)))}`;
  const line = isTight
    ? ""
    : `M${write(start)}L${write(add(middle, scale(direction, -half)))}M${write(add(middle, scale(direction, half)))}L${write(end)}`;
  const label = labelOff ? add(middle, add(scale(direction, labelOff.x), scale(right, labelOff.y))) : middle;
  let degrees = (Math.atan2(direction.y, direction.x) * 180) / Math.PI;
  // Never upside down.
  if (degrees > 90.01 || degrees <= -89.99) degrees += 180;
  return (
    <g className={["size", look, attributes ? "" : "still"].join(" ")} {...attributes}>
      <path d={line + tick(start) + tick(end)} />
      <g transform={`translate(${write(label)}) rotate(${degrees.toFixed(2)})`}>
        <rect x={-half} y={-11} width={half * 2} height={22} rx={4} />
        <text>
          {text}
          <tspan className="unit"> cm</tspan>
        </text>
      </g>
    </g>
  );
}
