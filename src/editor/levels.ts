// The selected level, and typing its height and its ceiling. See "Editor" in data-model.md of levels.
import { LIMITS, type PlacedLevel, type Plan, type Point, type Room, type FloorSession, type Transaction, call, ceilingAbove, levelAt, levelsIn, readHeight } from "../core";
import { type Refused, tryOut } from "./modes";
import { outside } from "./openings";

/** What can be typed in the settings of a level. */
export type LevelSetting = "height" | "ceiling";

/** Typing one of them. */
export interface SettingLevel extends Partial<Refused> {
  readonly kind: "level-setting";
  /** A point in the level. */
  readonly at: Point;
  readonly setting: LevelSetting;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

const NO_HEIGHT = "Enter a height in centimetres";
const RANGES = { height: LIMITS.levelHeight, ceiling: LIMITS.levelCeiling };

export function typeLevelSetting(session: FloorSession, at: Point, setting: LevelSetting, text: string): SettingLevel {
  const open = { kind: "level-setting", at, setting, text, preview: session.plan } as const;
  const length = readHeight(text);
  if (length === undefined) return { ...open, reason: NO_HEIGHT };
  // What the field already said, as for a wall.
  if (length === Math.round(levelAt(session.plan, at)?.[setting] ?? Number.NaN)) return open;
  const reason = outside(RANGES[setting], length);
  if (reason !== undefined) return { ...open, reason };
  const tried = tryOut(session, call("set-level", { x: at.x, y: at.y, [setting]: length }));
  return tried.ok ? { ...open, preview: tried.preview, transaction: tried.transaction } : { ...open, ...tried.refused };
}

/** A ceiling of its own for a level, as high as the one that it has, as far as the limits allow. */
export function ownCeiling(level: PlacedLevel, ofFloor: number): number {
  const { min, max } = LIMITS.levelCeiling;
  return Math.max(min, Math.min(ceilingAbove(level, ofFloor) - level.height, max));
}

/** The only level of a room, or nothing when steps divide it. */
export function onlyLevel(plan: Plan, room: Room): PlacedLevel | undefined {
  const [level, another] = levelsIn(plan).filter((one) => one.room === room);
  return another ? undefined : level;
}

/** The wall or the step in the name of an edge. Another one can have its id. */
const ownerOf = (edge: string): string => edge.split(/[ :]/, 1)[0] ?? "";

/** The selected level after a change, if all that was around it still is. Otherwise, the point may be in another one. */
export function stillLevel(before: Plan, after: Plan, at: Point | undefined, gone: readonly string[] = []): Point | undefined {
  if (!at || before === after) return at;
  const [was, now] = [levelAt(before, at), levelAt(after, at)];
  return was && now && was.edges.size > 0 && [...was.edges].every((edge) => now.edges.has(edge) && !gone.includes(ownerOf(edge))) ? at : undefined;
}
