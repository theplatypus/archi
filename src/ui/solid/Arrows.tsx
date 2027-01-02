// The arrows of the selected piece, and what helps while one of them is pulled.
import { useSyncExternalStore } from "react";
import { type Plan, type Point, formatLength, distance, underPiece } from "../../core";
import { coveringToTell } from "../../editor/covering";
import type { Pulling } from "../../editor/pulling";
import type { Arrow } from "../../editor/solid/arrows";
import { aroundPiece } from "../../editor/solid/places";
import type { Place } from "../../editor/solid/shapes";
import { type Camera, lineOnScreen } from "../../editor/solid/viewpoint";
import type { Size } from "../../editor/view";
import { CARE, HINT_HEIGHT, HINT_WIDTH, Words } from "../canvas/GestureHints";
import { useEditor, useEditorState } from "../useEditor";
import { arrowsIn, pulledAt } from "./arrows-on-screen";
import { pathThrough } from "./paths";
import type { Picture } from "./picture";

/** Pixels. */
const HEAD = { long: 13, wide: 7 };
const TEXT = { up: 14, aside: 24, edge: 80 };
const PAST_POINTER = { x: 16, y: 20 };
/** Millimetres around the piece of the line at the height that attracted it, and of a line on the floor on each side. */
const AROUND = 250;
const FAR = 100_000;

export function Arrows({ picture, camera }: { picture: Picture; camera: Camera }) {
  const editor = useEditor();
  const state = useEditorState((all) => all);
  const pointed = useSyncExternalStore(picture.subscribe, () => picture.progress().arrow);
  const pulling = state.mode.kind === "pulling-piece" ? state.mode : undefined;
  return (
    <>
      {pulling && <Attracted pulling={pulling} camera={camera} />}
      {arrowsIn(editor).map((arrow) => (
        <ArrowSign key={arrow.axis} arrow={arrow} isLit={pulling !== undefined || pointed === arrow.axis}>
          {pulling && <Gone arrow={arrow} text={howFar(state.plan, pulling)} width={state.size.width} />}
        </ArrowSign>
      ))}
    </>
  );
}

const write = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** From one end to the other, 1 long. */
function towards({ start, tip }: Arrow): Point {
  const long = distance(start, tip);
  return { x: (tip.x - start.x) / long, y: (tip.y - start.y) / long };
}

function ArrowSign({ arrow, isLit, children }: { arrow: Arrow; isLit: boolean; children: React.ReactNode }) {
  const { axis, start, tip } = arrow;
  const way = towards(arrow);
  const neck = { x: tip.x - way.x * HEAD.long, y: tip.y - way.y * HEAD.long };
  const side = (by: number) => ({ x: neck.x - way.y * by, y: neck.y + way.x * by });
  const line = `M${write(start)}L${write(neck)}`;
  const head = `M${write(tip)}L${write(side(HEAD.wide))}L${write(side(-HEAD.wide))}Z`;
  return (
    <g className={isLit ? "arrow lit" : "arrow"} data-arrow={axis} aria-hidden="true">
      <path className="halo" d={line + head} />
      <path className="line" d={line} />
      <path className="head" d={head} />
      {children}
    </g>
  );
}

function howFar(before: Plan, { piece: id, axis, preview }: Pulling): string {
  const [from, to] = [before.pieces.get(id), preview.pieces.get(id)];
  if (!from || !to) return "";
  return axis === "up" ? `${formatLength(to.aboveFloor)} cm above the floor` : `${formatLength(distance(from, to))} cm`;
}

function Gone({ arrow, text, width }: { arrow: Arrow; text: string; width: number }) {
  const way = towards(arrow);
  const isUp = arrow.axis === "up";
  const by = isUp ? TEXT.up : TEXT.aside;
  const x = Math.max(TEXT.edge, Math.min(width - TEXT.edge, arrow.tip.x + way.x * by));
  return (
    <text x={x} y={arrow.tip.y + way.y * by + (isUp ? 0 : 5)}>
      {text}
    </text>
  );
}

/** Where the piece would stand, and the line or the height that attracts. */
function Attracted({ pulling: { piece: id, preview, guides, level }, camera }: { pulling: Pulling; camera: Camera }) {
  const piece = preview.pieces.get(id);
  if (!piece) return null;
  const floor = underPiece(preview, piece).height;
  const lines = guides.map(({ through, direction }) => {
    const at = (by: number): Place => [through.x + direction.x * by, floor, through.y + direction.y * by];
    const ends = lineOnScreen(camera, at(-FAR), at(FAR));
    return ends ? `M${write(ends[0])}L${write(ends[1])}` : "";
  });
  const around = level === undefined ? [] : [pathThrough(camera, aroundPiece(preview, id, level, AROUND))];
  return (
    <>
      <path className="landing" d={pathThrough(camera, aroundPiece(preview, id, floor))} />
      {[...lines, ...around].map((path, i) => (
        <path key={i} className="guide" fill="none" d={path} />
      ))}
    </>
  );
}

/** By the pointer: why the piece stays behind, or what it covers now. */
export function PullHint() {
  const editor = useEditor();
  const state = useEditorState((all) => all);
  const at = pulledAt.get(editor);
  if (state.mode.kind !== "pulling-piece" || !at) return null;
  const { reason } = state.mode;
  const text = reason ?? coveringToTell(state);
  if (text === undefined) return null;
  const size = reason === undefined ? CARE : { width: HINT_WIDTH, height: HINT_HEIGHT };
  return <Words text={text} look={reason === undefined ? "care" : "reason"} place={besidePointer(at, state.size, size)} />;
}

/** On its right and under it, or on its left when there is no room. */
export function besidePointer(at: Point, { width, height }: Size, words: Size) {
  const isOnLeft = at.x + PAST_POINTER.x + words.width > width;
  return { ...(isOnLeft ? { right: width - at.x + PAST_POINTER.x } : { left: at.x + PAST_POINTER.x }), top: Math.min(at.y + PAST_POINTER.y, height - words.height) };
}
