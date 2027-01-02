// What is drawn over the home in 3D, on screen, so that it keeps its size: names of rooms, what is selected, signs, and the way back from an empty floor.
import { useSyncExternalStore } from "react";
import { DEFAULT_ROOM_NAME, type Point, computed, formatArea, levelAt } from "../../core";
import type { News } from "../../editor/changes";
import { type Sight, isSeen } from "../../editor/solid/looking";
import { aroundLevel, holeOf, outlinesOf, sidesOf, topOfOpening, topOfPiece, topOfWall } from "../../editor/solid/places";
import type { Place } from "../../editor/solid/shapes";
import { toScreen } from "../../editor/solid/viewpoint";
import { type EditorState, lockInTheWay } from "../../editor/store";
import { CoveringSign, markedIn } from "../canvas/Coverings";
import { Padlock } from "../canvas/Locks";
import { useEditor, useEditorState } from "../useEditor";
import { HINT_HEIGHT, HINT_WIDTH, Words } from "../canvas/GestureHints";
import { Arrows, PullHint, besidePointer } from "./Arrows";
import { NEAREST, pathThrough } from "./paths";
import { type Picture, sightIn } from "./picture";

/** Square pixels under which a room is too small on screen for its name, and degrees under which its floor is seen from too low. */
const SMALLEST_NAMED = 6_000;
const LOWEST_NAMED = 22;
/** Millimetres between the top of something and its sign. */
/** Of the circle where the user would stand, and how far it lies over the floor. */
const SPOT = 280;
const OVER_FLOOR = 10;
/** Pixels from the top, before the pointer has been over the home. */
const HIGHEST_HINT = 60;
const OVER = { piece: 40, opening: -140 };

export function SolidMarks({ picture }: { picture: Picture }) {
  const editor = useEditor();
  const state = useEditorState((all) => all);
  const progress = useSyncExternalStore(picture.subscribe, picture.progress);
  const sight = sightIn(editor, progress);
  if (!sight) return null;
  // On an empty floor over others, those can be seen.
  if (sight.plan.walls.size === 0 && sight.plan.pieces.size === 0 && !sight.scene.parts.some(({ is }) => is === "below")) return <Nothing />;
  if (progress.isFlying) return null;
  return (
    <>
      <svg className="solid-marks">
        {!state.inside && (state.outside?.tilt ?? 0) >= LOWEST_NAMED && <Names sight={sight} />}
        {state.news && <Fresh sight={sight} news={state.news} />}
        <Chosen sight={sight} state={state} />
        <Signs sight={sight} lit={lockInTheWay(state)} />
        {state.mode.kind === "entering" && state.mode.at && <Spot sight={sight} at={state.mode.at} />}
        <Arrows picture={picture} camera={sight.camera} />
      </svg>
      <PullHint />
      <EnteringHint picture={picture} />
    </>
  );
}

function Nothing() {
  const editor = useEditor();
  return (
    <div className="card nothing">
      <p>There is nothing to see in 3D yet.</p>
      <button type="button" className="tool primary" onClick={() => editor.showPlan()}>
        Back to the plan
      </button>
    </div>
  );
}

/** On the floor of their rooms, where nothing stands in front of them. */
function Names({ sight }: { sight: Sight }) {
  const { plan, camera } = sight;
  return computed(plan).rooms.map(({ name = DEFAULT_ROOM_NAME, area, labelAt }, i) => {
    const at = toScreen(camera, [labelAt.x, levelAt(plan, labelAt)?.height ?? 0, labelAt.y]);
    const { x, y, far } = at;
    if (far < NEAREST || area * (camera.focal / far) ** 2 < SMALLEST_NAMED || !isSeen(sight, at)) return null;
    return (
      <g key={i} className="room">
        <text x={x} y={y - 2}>
          {name}
        </text>
        <text className="area" x={x} y={y + 15}>
          {formatArea(area)}
        </text>
      </g>
    );
  });
}

/** Where the user would stand. */
function Spot({ sight: { plan, camera }, at }: { sight: Sight; at: Point }) {
  const up = (levelAt(plan, at)?.height ?? 0) + OVER_FLOOR;
  const around = Array.from({ length: 28 }, (_, i): Place => [at.x + SPOT * Math.cos((i * Math.PI) / 14), up, at.y + SPOT * Math.sin((i * Math.PI) / 14)]);
  return <path className="spot" d={pathThrough(camera, around)} />;
}

/** By the pointer, while the user chooses where to stand. */
function EnteringHint({ picture }: { picture: Picture }) {
  const { mode, size } = useEditorState((state) => state);
  const at = useSyncExternalStore(picture.subscribe, () => picture.progress().pointer);
  if (mode.kind !== "entering") return null;
  const text = mode.at ? "Click to stand here. Esc to cancel" : "Point at the floor of a room";
  return <Words text={text} look={undefined} place={besidePointer(at ?? { x: size.width / 2 - HINT_WIDTH / 2, y: HIGHEST_HINT }, size, { width: HINT_WIDTH, height: HINT_HEIGHT })} />;
}

/** What an assistant has just changed, as on the plan. Another change starts the fading again, and moving the view doesn't. */
function Fresh({ sight: { plan, ceiling, camera }, news }: { sight: Sight; news: News }) {
  return outlinesOf(plan, ceiling, news).map(({ key, lines }) => <path key={`${news.id} ${key}`} className="fresh" d={lines.map((places) => pathThrough(camera, places)).join("")} />);
}

/** The lines of what its colour doesn't show well enough: an opening, and the level or the step that was selected on the plan. */
function Chosen({ sight: { plan, ceiling, camera }, state: { opening, level, step } }: { sight: Sight; state: EditorState }) {
  const paths = [
    ...(opening !== undefined && plan.openings.has(opening) ? [pathThrough(camera, holeOf(plan, ceiling, opening))] : []),
    ...(level ? [aroundLevel(plan, level).map((places) => pathThrough(camera, places)).join("")] : []),
    ...(step ? sidesOf(plan, step.id).map((places) => pathThrough(camera, places)) : []),
  ];
  return paths.map((path, i) => <path key={i} className="chosen" d={path} />);
}

/** Over what covers something or is too tall, and over locked walls. */
function Signs({ sight: { plan, ceiling, camera }, lit }: { sight: Sight; lit: string | undefined }) {
  const { pieces, openings } = markedIn(plan, ceiling);
  const over = ([x, up, y]: Place, by: number) => toScreen(camera, [x, up + by, y]);
  const signs = [
    ...openings.map(({ id }) => ({ id, at: over(topOfOpening(plan, ceiling, id), OVER.opening) })),
    ...pieces.map(({ id }) => ({ id, at: over(topOfPiece(plan, id), OVER.piece) })),
  ];
  const locks = [...plan.walls.values()].filter(({ locked }) => locked).map(({ id }) => ({ id, at: over(topOfWall(plan, ceiling, id), 0) }));
  return (
    <>
      <g className="coverings" aria-hidden="true">
        {signs.map(({ id, at }) => at.far >= NEAREST && <CoveringSign key={id} id={id} at={at} />)}
      </g>
      {locks.map(({ id, at }) => at.far >= NEAREST && <Padlock key={id} at={at} isLit={id === lit} />)}
    </>
  );
}
