// The selected level, and typing its height. See "Editor" in data-model.md of levels.
import { LIMITS, type Plan, type Point, type FloorSession, type Transaction, call, levelAt, readHeight } from "../core";
import { type Refused, tryOut } from "./modes";
import { outside } from "./openings";

/** Typing a setting of a level. */
export interface SettingLevel extends Partial<Refused> {
  readonly kind: "level-setting";
  /** A point in the level. */
  readonly at: Point;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

const NO_HEIGHT = "Enter a height in centimetres";

export function typeHeight(session: FloorSession, at: Point, text: string): SettingLevel {
  const open = { kind: "level-setting", at, text, preview: session.plan } as const;
  const height = readHeight(text);
  if (height === undefined) return { ...open, reason: NO_HEIGHT };
  // What the field already said, as for a wall.
  if (height === Math.round(levelAt(session.plan, at)?.height ?? Number.NaN)) return open;
  const reason = outside(LIMITS.levelHeight, height);
  if (reason !== undefined) return { ...open, reason };
  const tried = tryOut(session, call("set-level", { x: at.x, y: at.y, height }));
  return tried.ok ? { ...open, preview: tried.preview, transaction: tried.transaction } : { ...open, ...tried.refused };
}

/** The selected level after a change, if all that was around it still is. Otherwise, the point may be in another one. */
export function stillLevel(before: Plan, after: Plan, at: Point | undefined): Point | undefined {
  if (!at || before === after) return at;
  const [was, now] = [levelAt(before, at), levelAt(after, at)];
  return was && now && was.edges.size > 0 && [...was.edges].every((edge) => now.edges.has(edge)) ? at : undefined;
}
