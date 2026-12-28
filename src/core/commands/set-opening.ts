import { z } from "zod";
import { withOpenings } from "../plan/computed";
import { type DoorType, type Opening, type Plan, usualWidth } from "../plan/model";
import { nearestPlace } from "../plan/openings";
import { MAY_BE_COVERED, aboveFloor, defineCommand, doorType, hinges, id, onlyGiven, openingSize, opensTo, unknownElement } from "./command";
import { wrongFor } from "./place-opening";

export const setOpening = defineCommand({
  name: "set-opening",
  title: "Change opening",
  description:
    "Changes the settings of a door, a window or a plain opening, in millimetres. Only what is named changes. keeps tells " +
    "what stays in place when the width changes: the middle, or the edge towards the start or the end of the wall. type, " +
    "hinges and opensTo are for doors only, aboveFloor for windows only. A new door type without a width also gives the " +
    "door the usual width of that type, unless its width was changed before or there is no space." +
    MAY_BE_COVERED,
  capability: "edit",
  input: z.strictObject({
    opening: id,
    width: openingSize.optional(),
    height: openingSize.optional(),
    aboveFloor: aboveFloor.optional(),
    type: doorType.optional(),
    hinges: hinges.optional(),
    opensTo: opensTo.optional(),
    keeps: z.enum(["middle", "start", "end"]).optional(),
  }),
  run(plan, { opening: openingId, keeps = "middle", width: given, ...settings }) {
    const opening = plan.openings.get(openingId);
    if (!opening) return unknownElement("opening", openingId);
    const wrong = wrongFor(opening.kind, settings);
    if (wrong) return wrong;
    const placed = (width: number) => ({ width, at: opening.at + towards[keeps] * (width - opening.width) });
    const width = given ?? widthOfType(plan, opening, settings.type, (value) => placed(value).at);
    const changed = { ...opening, ...onlyGiven(settings), ...placed(width) };
    return { plan: withOpenings(plan, new Map(plan.openings).set(openingId, changed)) };
  },
});

/** How far the middle goes when the width grows by 1. */
const towards = { start: 0.5, middle: 0, end: -0.5 } as const;

/** FR-019. A width that isn't the usual one was chosen, so it stays. */
function widthOfType(plan: Plan, opening: Opening, type: DoorType | undefined, placeFor: (width: number) => number): number {
  if (opening.kind !== "door" || type === undefined || opening.width !== usualWidth(opening.type)) return opening.width;
  const usual = usualWidth(type);
  const at = placeFor(usual);
  const nearest = nearestPlace(plan, opening.wall, usual, at, opening.id);
  return nearest && Math.abs(nearest.at - at) < 0.01 ? usual : opening.width;
}
