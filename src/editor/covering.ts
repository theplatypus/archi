// What the label says when a gesture makes a piece of furniture cover an opening. Only a warning: nothing here can stop an edit.
import { coveringsIn, newCoverings } from "../core";
import { type EditorState, isGesture, shownPlan } from "./store";

/** The piece or the opening that is held. All that a placed one covers is new, so it needs no name here. */
function heldIn({ mode }: EditorState): string | undefined {
  if (mode.kind === "moving-piece") return mode.grip.id;
  if (mode.kind === "stretching") return mode.piece;
  return mode.kind === "sliding" || mode.kind === "widening" ? mode.opening : undefined;
}

/**
 * Why what is held covers something, or else what the gesture has covered since it began. A reason why it goes no further comes
 * first, so there is nothing to tell then.
 */
export function coveringToTell(state: EditorState): string | undefined {
  const { mode, plan } = state;
  if (!isGesture(mode) && mode.kind !== "furnishing" && mode.kind !== "placing") return undefined;
  if ("reason" in mode && mode.reason !== undefined) return undefined;
  const shown = shownPlan(state);
  const held = heldIn(state);
  const own = held === undefined ? undefined : coveringsIn(shown).find(({ piece, opening }) => piece === held || opening === held);
  return (own ?? newCoverings(plan, shown)[0])?.message;
}
