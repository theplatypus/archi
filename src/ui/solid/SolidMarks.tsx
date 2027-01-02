// What is drawn over the home in 3D, on screen, so that it keeps its size: names of rooms, what is selected, signs, and the way back from an empty floor.
import { useSyncExternalStore } from "react";
import { DEFAULT_ROOM_NAME, computed, formatArea, levelAt } from "../../core";
import { levelsOf } from "../../editor/solid/levels";
import { type Sight, isSeen } from "../../editor/solid/looking";
import { holeOf, topOfOpening, topOfPiece, topOfWall } from "../../editor/solid/places";
import type { Place } from "../../editor/solid/shapes";
import { type Camera, toScreen } from "../../editor/solid/viewpoint";
import { type EditorState, lockInTheWay } from "../../editor/store";
import { CoveringSign, markedIn } from "../canvas/Coverings";
import { Padlock } from "../canvas/Locks";
import { useEditor, useEditorState } from "../useEditor";
import { type Picture, sightIn } from "./picture";

/** Square pixels under which a room is too small on screen for its name, and degrees under which its floor is seen from too low. */
const SMALLEST_NAMED = 6_000;
const LOWEST_NAMED = 22;
/** Millimetres between the top of something and its sign. */
const OVER = { piece: 40, opening: -140 };
/** Closer to the eye than this, in millimetres, nothing is drawn. */
const NEAREST = 100;

export function SolidMarks({ picture }: { picture: Picture }) {
  const editor = useEditor();
  const state = useEditorState((all) => all);
  const progress = useSyncExternalStore(picture.subscribe, picture.progress);
  const sight = sightIn(editor, progress);
  if (!sight) return null;
  if (sight.plan.walls.size === 0 && sight.plan.pieces.size === 0) return <Nothing />;
  if (progress.isFlying) return null;
  return (
    <svg className="solid-marks">
      {(state.outside?.tilt ?? 0) >= LOWEST_NAMED && <Names sight={sight} />}
      <Chosen sight={sight} state={state} />
      <Signs sight={sight} lit={lockInTheWay(state)} />
    </svg>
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

/** Around these places, or nothing when one is behind the eye. */
function pathThrough(camera: Camera, places: readonly Place[]): string {
  const points = places.map((place) => toScreen(camera, place));
  return points.some(({ far }) => far < NEAREST) ? "" : `M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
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

/** The lines of what its colour doesn't show well enough: an opening, and the level or the step that was selected on the plan. */
function Chosen({ sight: { plan, ceiling, camera }, state: { opening, level: at, step } }: { sight: Sight; state: EditorState }) {
  const level = at && levelAt(plan, at);
  const sides = step ? (levelsOf(plan).sides.get(step.id) ?? []) : [];
  const paths = [
    ...(opening !== undefined && plan.openings.has(opening) ? [pathThrough(camera, holeOf(plan, ceiling, opening))] : []),
    ...(level ? [[level.outline, ...level.holes].map((points) => pathThrough(camera, points.map(({ x, y }): Place => [x, level.height, y]))).join("")] : []),
    ...sides.map(({ start, end, left, right }) =>
      pathThrough(camera, [[start.x, left.height, start.y], [end.x, left.height, end.y], [end.x, right.height, end.y], [start.x, right.height, start.y]]),
    ),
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
