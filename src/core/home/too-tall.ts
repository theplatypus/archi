// What goes higher than the ceiling of its floor. Only a warning, as for what covers an opening: neither the rules nor a
// command that changes something may ask for it. See "Too tall" in data-model.md of several levels.
import { computed } from "../plan/computed";
import type { Opening, Plan } from "../plan/model";
import { roomAround, startsSentence } from "../plan/pieces";
import { type Standing, besideOpening, lowestCeiling, underPiece } from "../plan/standing";
import { formatLength } from "../units";
import type { Floor } from "./home";

/** Heights are typed in whole millimetres. */
const SAME = 0.01;

export interface TooTall {
  /** One of both. */
  readonly piece?: string;
  readonly opening?: string;
  readonly message: string;
}

const CALLED = { door: "door", window: "window", plain: "opening" } as const satisfies Record<Opening["kind"], string>;

/** For the last ceiling only: it changes seldom, and the plan at every step of a gesture. */
const known = new WeakMap<Plan, { readonly ceiling: number; readonly found: readonly TooTall[] }>();

/** Only what is in a room, or in one of its walls: outside there is no ceiling. */
export function tooTallIn({ plan, ceiling }: Pick<Floor, "plan" | "ceiling">): readonly TooTall[] {
  const before = known.get(plan);
  if (before?.ceiling === ceiling) return before.found;
  /** From the level under or beside it, as users type heights. */
  const why = (what: string, top: number, stands: Standing) =>
    `${what} goes up to ${formatLength(top - stands.height)} cm, the ceiling is at ${formatLength(lowestCeiling(stands, ceiling) - stands.height)} cm`;
  const isOver = (top: number, stands: Standing) => top > lowestCeiling(stands, ceiling) + SAME;
  const pieces = [...plan.pieces.values()].flatMap((piece) => {
    const stands = underPiece(plan, piece);
    const top = stands.height + piece.aboveFloor + piece.height;
    return isOver(top, stands) && roomAround(plan, piece) ? [{ piece: piece.id, message: why(startsSentence(piece), top, stands) }] : [];
  });
  const high = [...plan.openings.values()].filter((opening) => isOver(opening.bottom + opening.height, besideOpening(plan, opening)));
  const ofRooms = high.length === 0 ? undefined : new Set(computed(plan).rooms.flatMap(({ faces }) => faces.map(({ wall }) => wall)));
  const openings = high.filter(({ wall }) => ofRooms?.has(wall)).map((opening) => ({ opening: opening.id, message: why(`The ${CALLED[opening.kind]}`, opening.bottom + opening.height, besideOpening(plan, opening)) }));
  const found = [...pieces, ...openings];
  known.set(plan, { ceiling, found });
  return found;
}

const keyOf = ({ piece, opening }: TooTall) => (piece === undefined ? `opening ${opening}` : `piece ${piece}`);

/** What wasn't too tall before a change, a lower ceiling included. What is `gone` is another one now, even with the same id. */
export function newTooTall(before: Floor | undefined, after: Floor, gone: readonly string[] = []): readonly TooTall[] {
  if (before === after) return [];
  const was = new Set((before ? tooTallIn(before) : []).filter(({ piece, opening }) => !gone.includes(piece ?? opening ?? "")).map(keyOf));
  return tooTallIn(after).filter((found) => !was.has(keyOf(found)));
}
