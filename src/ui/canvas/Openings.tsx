// Doors, windows and plain openings, with the usual signs of a floor plan.
import { memo } from "react";
import { type Door, type Opening, type Plan, type Point, type Window, edgesOf, waysOf } from "../../core";
import { SLIDING, TILT, placesOn } from "../../editor/openings";
import { gripAttributes } from "./useGestures";
import { pathOf } from "./Walls";

/** Half the thickness of the glass, in millimetres. */
const GLASS = 25;
/** The thickness of an open leaf of a window, and of each pane of a sliding one. */
const PANE = 40;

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
  const { from, to } = edgesOf(opening);
  const whole = pathOf([on(from, faces.left), on(to, faces.left), on(to, faces.right), on(from, faces.right)]);
  return (
    <g className={isSelected ? `opening ${opening.kind} selected` : `opening ${opening.kind}`}>
      <Shape plan={plan} opening={opening} />
      <path className="opening-grip" style={{ cursor: cursorAlong(direction) }} d={whole} {...gripAttributes({ kind: "opening", id: opening.id })} />
    </g>
  );
}

const FadedSign = ({ plan, opening }: { plan: Plan; opening: Opening }) => (
  <g className={`faded-opening ${opening.kind}`}>
    <Shape plan={plan} opening={opening} />
  </g>
);

function Shape({ plan, opening }: { plan: Plan; opening: Opening }) {
  const { on, faces } = placesOn(plan, opening.wall);
  const { left, right } = faces;
  const { from, to } = edgesOf(opening);
  const across = (first: number, last: number) => pathOf([on(from, first), on(to, first), on(to, last), on(from, last)]);
  const middle = (left + right) / 2;
  const whole = across(left, right);
  const faceLines = line(on(from, left), on(to, left)) + line(on(from, right), on(to, right));
  return (
    <>
      <path className="hole" d={whole} />
      <path className="hole-edges" d={faceLines} />
      <path d={line(on(from, left), on(from, right)) + line(on(to, left), on(to, right))} />
      {opening.kind === "window" && <path className="glass" d={opening.type === "sliding" ? whole : whole + across(middle - GLASS, middle + GLASS)} />}
      {opening.kind === "plain" && <path className="dashed" d={faceLines} />}
      {opening.kind !== "plain" && <Leaves plan={plan} opening={opening} />}
      {opening.kind === "window" && (opening.type === "tilting" || (opening.alsoTilts && waysOf(opening).alsoTilts)) && <Tilted plan={plan} window={opening} />}
    </>
  );
}

/** Those of another floor, without anything to catch. Drawn again only when the list changes. */
export const FadedOpenings = memo(function FadedOpenings({ plan, ids }: { plan: Plan; /** Joined, so that the same ones are the same list. */ ids: string }) {
  return ids.split(" ").map((id) => {
    const opening = plan.openings.get(id);
    return opening && <FadedSign key={id} plan={plan} opening={opening} />;
  });
});

interface LeavesProps {
  readonly plan: Plan;
  readonly opening: Door | Window;
}

/** What comes out of the wall, and the panes of a sliding window in it. */
function Leaves({ plan, opening }: LeavesProps) {
  const { from, to } = edgesOf(opening);
  const isWindow = opening.kind === "window";
  switch (opening.type) {
    case "sliding":
      return isWindow ? <SlidingPanes plan={plan} opening={opening} /> : <SlidingLeaf plan={plan} opening={opening} />;
    case "single": {
      const [hinge, closed] = opening.hinges === "start" ? [from, to] : [to, from];
      return <Swing plan={plan} opening={opening} hinge={hinge} closed={closed} />;
    }
    case "double":
      return [from, to].map((hinge) => <Swing key={hinge} plan={plan} opening={opening} hinge={hinge} closed={opening.at} />);
    case "tilting":
    case "fixed":
      return null;
  }
}

/** A leaf open at a right angle, and the way its edge goes from there to where it is closed. */
function Swing({ plan, opening, hinge, closed }: LeavesProps & { hinge: number; closed: number }) {
  const { on, faces } = placesOn(plan, opening.wall);
  const opensRight = opening.opensTo === "right";
  const width = Math.abs(closed - hinge);
  const face = faces[opening.opensTo];
  const edge = face + (opensRight ? width : -width);
  const open = on(hinge, edge);
  const end = on(closed, face);
  const turnsLeft = opensRight === hinge < closed;
  const inner = hinge + Math.sign(closed - hinge) * PANE;
  return (
    <>
      {opening.kind === "window" ? (
        <path className="leaf pane" d={pathOf([on(hinge, face), on(inner, face), on(inner, edge), open])} />
      ) : (
        <path className="leaf" d={line(on(hinge, face), open)} />
      )}
      <path className="arc" d={`M${open.x} ${open.y}A${width} ${width} 0 0 ${turnsLeft ? 0 : 1} ${end.x} ${end.y}`} />
    </>
  );
}

/** Of the point of the arrow, in millimetres along and across. */
const POINT = { along: 50, across: 35 };

const wayOf = ({ hinges }: Door | Window) => (hinges === "start" ? -1 : 1);
const outwardsOf = ({ opensTo }: Door | Window) => (opensTo === "right" ? 1 : -1);

/** Beside the wall, to where the opening slides. */
function Arrow({ plan, opening, middle }: LeavesProps & { middle: number }) {
  const { on, faces } = placesOn(plan, opening.wall);
  const way = wayOf(opening);
  const arrow = faces[opening.opensTo] + outwardsOf(opening) * (SLIDING.gap + SLIDING.arrow);
  const half = (opening.width / 2) * 0.7;
  const tip = middle + way * half;
  const barb = (side: 1 | -1) => line(on(tip - way * POINT.along, arrow + side * POINT.across), on(tip, arrow));
  return <path className="arc" d={line(on(middle - way * half, arrow), on(tip, arrow)) + barb(1) + barb(-1)} />;
}

/** Beside the wall, half open. */
function SlidingLeaf({ plan, opening }: LeavesProps) {
  const { on, faces } = placesOn(plan, opening.wall);
  const { from, to } = edgesOf(opening);
  const face = faces[opening.opensTo];
  const leaf = face + outwardsOf(opening) * SLIDING.gap;
  const half = opening.width / 2;
  const middle = opening.at + wayOf(opening) * half;
  return (
    <>
      <path className="dashed" d={line(on(from, face), on(to, face))} />
      <path className="leaf" d={line(on(middle - half, leaf), on(middle + half, leaf))} />
      <Arrow plan={plan} opening={opening} middle={middle} />
    </>
  );
}

/** Two panes in the wall, one behind the other. The one that slides is on the side the window opens to. */
function SlidingPanes({ plan, opening }: LeavesProps) {
  const { on, faces } = placesOn(plan, opening.wall);
  const { from, to } = edgesOf(opening);
  const way = wayOf(opening);
  const middle = (faces.left + faces.right) / 2;
  const thickness = outwardsOf(opening) * Math.min(PANE, (faces.right - faces.left) / 2);
  const over = way * Math.min(60, opening.width / 10);
  const [slides, stays] = way < 0 ? [to, from] : [from, to];
  const pane = (edge: number, inner: number, side: number) => pathOf([on(edge, middle), on(inner, middle), on(inner, middle + side), on(edge, middle + side)]);
  return (
    <>
      <path className="pane" d={pane(stays, opening.at - over, -thickness)} />
      <path className="pane" d={pane(slides, opening.at + over, thickness)} />
      {/* Nearer to the pane that slides than to the other one. */}
      <Arrow plan={plan} opening={opening} middle={opening.at - way * (opening.width / 20)} />
    </>
  );
}

/** The top of a tilted window, in front of the wall. */
function Tilted({ plan, window }: { plan: Plan; window: Window }) {
  const { on, faces } = placesOn(plan, window.wall);
  const { from, to } = edgesOf(window);
  const face = faces[window.opensTo];
  const top = face + outwardsOf(window) * TILT;
  const narrower = Math.min(90, window.width / 6);
  return <path className="dashed" d={line(on(from, face), on(from + narrower, top)) + line(on(from + narrower, top), on(to - narrower, top)) + line(on(to - narrower, top), on(to, face))} />;
}

const line = (from: Point, to: Point) => `M${from.x} ${from.y}L${to.x} ${to.y}`;
