// Doors, windows and plain openings, with the usual signs of a floor plan.
import { memo } from "react";
import { type Door, type Opening, type Plan, type Point, edgesOf } from "../../core";
import { SLIDING, placesOn } from "../../editor/openings";
import { gripAttributes } from "./useGestures";
import { pathOf } from "./Walls";

/** Half the thickness of the glass, in millimetres. */
const GLASS = 25;

const NEARLY_STRAIGHT = 0.92;

/** For what moves along a wall. */
export function cursorAlong({ x, y }: Point) {
  if (Math.abs(x) > NEARLY_STRAIGHT) return "ew-resize";
  return Math.abs(y) > NEARLY_STRAIGHT ? "ns-resize" : "move";
}

/** Drawn in millimetres like walls, over them. */
export const Openings = memo(function Openings({ plan, selected }: { plan: Plan; selected: string | undefined }) {
  return [...plan.openings.values()].map((opening) => (
    <Sign key={opening.id} plan={plan} opening={opening} isSelected={opening.id === selected} />
  ));
});

function Sign({ plan, opening, isSelected }: { plan: Plan; opening: Opening; isSelected: boolean }) {
  const { on, faces, direction } = placesOn(plan, opening.wall);
  const { left, right } = faces;
  const { from, to } = edgesOf(opening);
  const across = (first: number, last: number) => pathOf([on(from, first), on(to, first), on(to, last), on(from, last)]);
  const middle = (left + right) / 2;
  const whole = across(left, right);
  const faceLines = line(on(from, left), on(to, left)) + line(on(from, right), on(to, right));
  return (
    <g className={isSelected ? `opening ${opening.kind} selected` : `opening ${opening.kind}`}>
      <path className="hole" d={whole} />
      <path className="hole-edges" d={faceLines} />
      <path d={line(on(from, left), on(from, right)) + line(on(to, left), on(to, right))} />
      {opening.kind === "window" && <path className="glass" d={whole + across(middle - GLASS, middle + GLASS)} />}
      {opening.kind === "plain" && <path className="dashed" d={faceLines} />}
      {opening.kind === "door" && <Leaves plan={plan} door={opening} />}
      <path className="opening-grip" style={{ cursor: cursorAlong(direction) }} d={whole} {...gripAttributes({ kind: "opening", id: opening.id })} />
    </g>
  );
}

interface LeavesProps {
  readonly plan: Plan;
  readonly door: Door;
}

function Leaves({ plan, door }: LeavesProps) {
  const { from, to } = edgesOf(door);
  if (door.type === "sliding") return <SlidingLeaf plan={plan} door={door} />;
  if (door.type === "single") {
    const [hinge, closed] = door.hinges === "start" ? [from, to] : [to, from];
    return <Swing plan={plan} door={door} hinge={hinge} closed={closed} />;
  }
  return [from, to].map((hinge) => <Swing key={hinge} plan={plan} door={door} hinge={hinge} closed={door.at} />);
}

/** A leaf open at a right angle, and the way its edge goes from there to where it is closed. */
function Swing({ plan, door, hinge, closed }: LeavesProps & { hinge: number; closed: number }) {
  const { on, faces } = placesOn(plan, door.wall);
  const opensRight = door.opensTo === "right";
  const width = Math.abs(closed - hinge);
  const face = faces[door.opensTo];
  const open = on(hinge, face + (opensRight ? width : -width));
  const end = on(closed, face);
  const turnsLeft = opensRight === hinge < closed;
  return (
    <>
      <path className="leaf" d={line(on(hinge, face), open)} />
      <path className="arc" d={`M${open.x} ${open.y}A${width} ${width} 0 0 ${turnsLeft ? 0 : 1} ${end.x} ${end.y}`} />
    </>
  );
}

/** Of the point of the arrow, in millimetres along and across. */
const POINT = { along: 50, across: 35 };

/** Beside the wall, half open, with an arrow to where it slides. */
function SlidingLeaf({ plan, door }: LeavesProps) {
  const { on, faces } = placesOn(plan, door.wall);
  const outwards = door.opensTo === "right" ? 1 : -1;
  const way = door.hinges === "start" ? -1 : 1;
  const { from, to } = edgesOf(door);
  const face = faces[door.opensTo];
  const leaf = face + outwards * SLIDING.gap;
  const arrow = leaf + outwards * SLIDING.arrow;
  const half = door.width / 2;
  const middle = door.at + way * half;
  const tip = middle + way * half * 0.7;
  const barb = (side: 1 | -1) => line(on(tip - way * POINT.along, arrow + side * POINT.across), on(tip, arrow));
  return (
    <>
      <path className="dashed" d={line(on(from, face), on(to, face))} />
      <path className="leaf" d={line(on(middle - half, leaf), on(middle + half, leaf))} />
      <path className="arc" d={line(on(middle - way * half * 0.7, arrow), on(tip, arrow)) + barb(1) + barb(-1)} />
    </>
  );
}

const line = (from: Point, to: Point) => `M${from.x} ${from.y}L${to.x} ${to.y}`;
