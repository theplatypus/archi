// What the label says when a gesture makes a piece of furniture cover an opening, or something too tall for the ceiling. Only a
// warning: nothing here can stop an edit.
import { coveringsIn, floorOf, newCoverings, newTooTall, tooTallIn } from "../core";
import { type EditorState, isGesture, shownPlan } from "./store";

/** The piece or the opening that is held. All that a placed one covers is new, so it needs no name here. */
function heldIn({ mode }: EditorState): string | undefined {
  if (mode.kind === "moving-piece") return mode.grip.id;
  if (mode.kind === "stretching" || mode.kind === "pulling-piece") return mode.piece;
  return mode.kind === "sliding" || mode.kind === "widening" ? mode.opening : undefined;
}

/**
 * Why what is held covers something, or else what the gesture has covered since it began. What is too tall comes after both. A
 * reason why it goes no further comes first, so there is nothing to tell then.
 */
export function coveringToTell(state: EditorState): string | undefined {
  const { mode, plan, home, floor: id } = state;
  if (!isGesture(mode) && mode.kind !== "furnishing" && mode.kind !== "placing") return undefined;
  if ("reason" in mode && mode.reason !== undefined) return undefined;
  const shown = shownPlan(state);
  const held = heldIn(state);
  const isHeld = ({ piece, opening }: { piece?: string; opening?: string }) => held !== undefined && (piece === held || opening === held);
  const covering = coveringsIn(shown).find(isHeld) ?? newCoverings(plan, shown)[0];
  if (covering) return covering.message;
  const before = floorOf(home, id);
  const after = { ...before, plan: shown };
  return (tooTallIn(after).find(isHeld) ?? newTooTall(before, after)[0])?.message;
}
