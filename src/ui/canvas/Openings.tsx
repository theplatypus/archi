// Doors, windows and plain openings, with the usual signs of a floor plan.
import { memo } from "react";
import { type Door, type Opening, type Plan, type Point, edgesOf } from "../../core";
import { placesOn } from "../../editor/openings";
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
      {opening.kind === "door" && opening.type === "single" && <Swing plan={plan} door={opening} />}
      <path className="opening-grip" style={{ cursor: cursorAlong(direction) }} d={whole} {...gripAttributes({ kind: "opening", id: opening.id })} />
    </g>
  );
}

/** The door open at a right angle, and the way its edge goes. */
function Swing({ plan, door }: { plan: Plan; door: Door }) {
  const { on, faces } = placesOn(plan, door.wall);
  const { from, to } = edgesOf(door);
  const [hinge, closed] = door.hinges === "start" ? [from, to] : [to, from];
  const opensRight = door.opensTo === "right";
  const face = faces[door.opensTo];
  const open = on(hinge, face + (opensRight ? door.width : -door.width));
  const end = on(closed, face);
  const turnsLeft = opensRight === (door.hinges === "start");
  return (
    <>
      <path className="leaf" d={line(on(hinge, face), open)} />
      <path className="arc" d={`M${open.x} ${open.y}A${door.width} ${door.width} 0 0 ${turnsLeft ? 0 : 1} ${end.x} ${end.y}`} />
    </>
  );
}

const line = (from: Point, to: Point) => `M${from.x} ${from.y}L${to.x} ${to.y}`;
