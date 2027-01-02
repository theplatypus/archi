// The arrows as they are on screen now. What draws them, what takes them and what stands beside them ask here, so that all have the same.
import type { Point } from "../../core";
import { type Arrow, type Ways, arrowsOf } from "../../editor/solid/arrows";
import { type Editor, type EditorState, shownPlan } from "../../editor/store";
import { cameraIn } from "./picture";

interface Kept {
  readonly state: EditorState;
  readonly arrows: readonly Arrow[];
  readonly piece: string | undefined;
  readonly ways: Ways;
}

const last = new WeakMap<Editor, Kept>();
const NONE: readonly Arrow[] = [];

/** None for anything else than a selected piece, nor while something is being typed on the plan or placed. */
export function arrowsIn(editor: Editor): readonly Arrow[] {
  const state = editor.getState();
  const before = last.get(editor);
  if (before?.state === state) return before.arrows;
  const { piece, mode } = state;
  const isShown = mode.kind === "idle" || mode.kind === "pulling-piece" || mode.kind === "piece-setting" || mode.kind === "floor-setting";
  const camera = piece === undefined || !isShown || state.shows !== "solid" || state.inside ? undefined : cameraIn(state);
  const ways = before?.piece === piece ? before?.ways : undefined;
  const arrows = camera && piece !== undefined ? arrowsOf(camera, shownPlan(state), piece, ways, mode.kind === "pulling-piece" ? mode.axis : undefined) : NONE;
  last.set(editor, { state, arrows, piece, ways: { ...ways, ...Object.fromEntries(arrows.map(({ axis, way }) => [axis, way])) } });
  return arrows;
}

/** Where the pointer pulls, for the words beside it. */
export const pulledAt = new WeakMap<Editor, Point>();
