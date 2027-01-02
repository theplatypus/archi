// Placing, sliding and widening doors, windows and plain openings, typing their sizes, and where these go. As in modes.ts,
// each preview is a dry run of the session.
import {
  aboveFloorOf,
  besideOpening,
  type Call,
  type Face,
  LIMITS,
  type Opening,
  type Plan,
  type Point,
  type FloorSession,
  type Side,
  type Transaction,
  USUAL_SIZES,
  add,
  call,
  computed,
  cornerOf,
  directionOf,
  edgesOf,
  faceAt,
  formatLength,
  insideAt,
  levelAt,
  reach,
  readHeight,
  readLength,
  rightOf,
  scale,
  spaceOf,
  wallOf,
  waysOf,
} from "../core";
import { NO_LENGTH, type Refused, toCentimetres, tryOut } from "./modes";
import { type Guide, type PlaceByWall, landOpening, seenFrom, toStep, wallNear } from "./snapping";

export type OpeningKind = Opening["kind"];

export interface Placing extends Partial<Refused> {
  readonly kind: "placing";
  readonly openingKind: OpeningKind;
  /** Missing until the pointer moves over the plan. */
  readonly pointer?: Point;
  /** What a click would add. */
  readonly place?: { readonly opening: string; readonly preview: Plan; readonly transaction: Transaction };
  readonly guides: readonly Guide[];
}

const NO_SPACE = {
  door: "No space for a door here",
  window: "No space for a window here",
  plain: "No space for an opening here",
} as const;

export const startPlacing = (openingKind: OpeningKind): Placing => ({ kind: "placing", openingKind, guides: [] });

/** Shows what a click would add. `within` is the reach of the middle, 0 for none, and `touching` that of walls. */
export function aimOpening(session: FloorSession, { openingKind }: Placing, pointer: Point, { within, touching }: { within: number; touching: number }): Placing {
  const aiming: Placing = { ...startPlacing(openingKind), pointer };
  const near = wallNear(session.plan, pointer, touching);
  if (!near) return aiming;
  const { wall, along, side } = near;
  const landing = landOpening(session.plan, wall, USUAL_SIZES[openingKind].width, along, within);
  if (!landing) return { ...aiming, reason: NO_SPACE[openingKind] };
  const { position: at, guides } = landing;
  const opensTo = pointedSide(session.plan, openingKind, { wall, at }, side);
  const tried = tryOut(session, call("place-opening", { wall, at, kind: openingKind, ...(opensTo ? { opensTo } : {}) }));
  if (!tried.ok) return { ...aiming, ...tried.refused };
  const { preview, transaction } = tried;
  const opening = [...preview.openings.keys()].find((id) => !session.plan.openings.has(id));
  return opening === undefined ? aiming : { ...aiming, guides, place: { opening, preview, transaction } };
}

/** The side of the pointer, for what opens to it: doors, and windows where the wall has no single inside. */
const pointedSide = (plan: Plan, kind: OpeningKind, place: Pick<Opening, "wall" | "at">, side: Side | undefined): Side | undefined =>
  kind === "door" || (kind === "window" && insideAt(plan, place) === undefined) ? side : undefined;

/** What can be held of an opening: all of it, or its edge towards the start or the end of its wall. */
export interface OpeningGrip {
  readonly kind: "opening" | "start-edge" | "end-edge";
  readonly id: string;
}

export interface Sliding {
  readonly kind: "sliding";
  readonly opening: string;
  /** Distance along its wall from its middle to where it is held. */
  readonly held: number;
  /** The wall where it is now, and the side from which the pointer came to it. On its first wall, the side it opens to. */
  readonly wall: string;
  readonly side: Side | undefined;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
  readonly guides: readonly Guide[];
}

export interface Widening {
  readonly kind: "widening";
  readonly opening: string;
  readonly edge: "start" | "end";
  /** Distance along its wall from the edge to where it is held. */
  readonly held: number;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. */
  readonly transaction?: Transaction;
}

export function grabOpening(plan: Plan, { kind, id }: OpeningGrip, at: Point): Sliding | Widening | undefined {
  const opening = plan.openings.get(id);
  if (!opening) return undefined;
  const { along } = seenFrom(plan, opening.wall, at);
  if (kind === "opening") {
    return { kind: "sliding", opening: id, held: along - opening.at, wall: opening.wall, side: sideOf(opening), preview: plan, guides: [] };
  }
  const edge = kind === "start-edge" ? "start" : "end";
  const { from, to } = edgesOf(opening);
  return { kind: "widening", opening: id, edge, held: along - (edge === "start" ? from : to), preview: plan };
}

const sideOf = (opening: Opening): Side | undefined => (opening.kind === "plain" ? undefined : opening.opensTo);

/** How far the pointer has to be from the wall of an opening, and how near to another one, to move it there. */
interface Leaving {
  readonly leaving: number;
  readonly joining: number;
}

/** Moves the opening as close to the pointer as there is space. `within` is the reach of the middle, 0 for none. */
export function slide(session: FloorSession, mode: Sliding, pointer: Point, reach: Leaving & { readonly within: number }): Sliding {
  const { plan } = session;
  const opening = plan.openings.get(mode.opening);
  if (!opening) return mode;
  const goTo = (wall: string, side: Side | undefined): Sliding | undefined => {
    const isOwn = wall === opening.wall;
    const wanted = seenFrom(plan, wall, pointer).along - (isOwn ? mode.held : 0);
    const landing = landOpening(plan, wall, opening.width, wanted, reach.within, opening.id);
    if (!landing) return undefined;
    const opensTo = isOwn ? sideOf(opening) : pointedSide(plan, opening.kind, { wall, at: landing.position }, side);
    const tried = tryOut(session, call("move-opening", { opening: opening.id, wall, at: landing.position, ...(opensTo ? { opensTo } : {}) }));
    if (!tried.ok) return undefined;
    return { ...mode, wall, side: isOwn ? opensTo : side, preview: tried.preview, transaction: tried.transaction, guides: landing.guides };
  };
  const next = nextWall(plan, mode.wall, pointer, reach);
  const moved = next && goTo(next.wall, next.side);
  return moved ?? goTo(mode.wall, mode.side) ?? mode;
}

/** The wall to move to, once the pointer has clearly left the present one. */
function nextWall(plan: Plan, wall: string, pointer: Point, { leaving, joining }: Leaving): PlaceByWall | undefined {
  const { beside, past } = seenFrom(plan, wall, pointer);
  if (beside > leaving) return wallNear(plan, pointer, joining);
  // Dragging too far along a wall is common, so another one has to be right under the pointer.
  return past > leaving ? wallNear(plan, pointer, UNDER) : undefined;
}

/** One millimetre. */
const UNDER = 1;

/** Moves one edge to whole centimetres of width, as close to the pointer as there is space. The other edge stays. */
export function widen(session: FloorSession, mode: Widening, pointer: Point): Widening {
  const { plan } = session;
  const opening = plan.openings.get(mode.opening);
  const space = opening && spaceOf(plan, opening.id);
  if (!space) return mode;
  const { from, to } = edgesOf(opening);
  const edge = seenFrom(plan, opening.wall, pointer).along - mode.held;
  const [wanted, most] = mode.edge === "start" ? [to - edge, to - space.from] : [edge - from, space.to - from];
  const { min, max } = LIMITS.opening;
  const width = Math.max(min, Math.min(toStep(wanted), most, max));
  const tried = tryOut(session, call("set-opening", { opening: opening.id, width, keeps: mode.edge === "start" ? "end" : "start" }));
  return tried.ok ? { ...mode, preview: tried.preview, transaction: tried.transaction } : mode;
}

/** A size of an opening: its width, or its distance to the neighbour towards the start or the end of its wall. */
export type OpeningPart = "before" | "width" | "after";

export interface OpeningChoices {
  readonly text: string;
  /** For the width, the edge that moves. */
  readonly moves: "start" | "both" | "end";
}

export interface OpeningSizing extends OpeningChoices, Partial<Refused> {
  readonly kind: "opening-size";
  readonly opening: string;
  readonly part: OpeningPart;
  /** Where the size was clicked, in the plan. */
  readonly at: Point;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

function sizesOf(plan: Plan, id: string) {
  const opening = plan.openings.get(id);
  const space = spaceOf(plan, id);
  if (!opening || !space) return undefined;
  const { from, to } = edgesOf(opening);
  const lengths: Record<OpeningPart, number> = { before: from - space.from, width: opening.width, after: space.to - to };
  return { opening, space, lengths };
}

export function openOpeningSize(plan: Plan, opening: string, part: OpeningPart, at: Point): OpeningSizing | undefined {
  const sizes = sizesOf(plan, opening);
  return sizes && { kind: "opening-size", opening, part, at, text: toCentimetres(sizes.lengths[part]), moves: "both", preview: plan };
}

export function typeOpeningSize(session: FloorSession, mode: OpeningSizing, choices: Partial<OpeningChoices>): OpeningSizing {
  const { kind, opening, part, at, text, moves } = { ...mode, ...choices };
  return { kind, opening, part, at, text, moves, ...trySize(session, opening, part, text, moves) };
}

/** What a typed value gives, or why it isn't possible. Without a transaction, there is nothing to change. */
export type Typed = Partial<Refused> & { readonly preview: Plan; readonly transaction?: Transaction };

function tryTyped(session: FloorSession, command: Call): Typed {
  const tried = tryOut(session, command);
  return tried.ok ? { preview: tried.preview, transaction: tried.transaction } : { preview: session.plan, ...tried.refused };
}

/** Why a length isn't between its limits. */
export const outside = ({ min, max }: { min: number; max: number }, length: number): string | undefined =>
  length < min || length > max ? `From ${formatLength(min)} to ${formatLength(max)} cm` : undefined;

function trySize(session: FloorSession, id: string, part: OpeningPart, text: string, moves: OpeningChoices["moves"]): Typed {
  const { plan } = session;
  const same = { preview: plan };
  const sizes = sizesOf(plan, id);
  if (!sizes) return same;
  const { opening, space, lengths } = sizes;
  const length = readLength(text);
  if (length === undefined || (part === "width" && length === 0)) return { ...same, reason: NO_LENGTH };
  // What the field already said, as for a wall.
  if (length === Math.round(lengths[part])) return same;
  const reason = part === "width" ? outside(LIMITS.opening, length) : undefined;
  if (reason) return { ...same, reason };

  const { before, width, after } = lengths;
  const widest = { start: before + width, both: 2 * Math.min(before, after) + width, end: width + after }[moves];
  // In whole millimetres, as typed.
  const most = Math.floor((part === "width" ? widest : before + after) + 0.01);
  if (length > most) return { ...same, reason: `No space. At most ${toCentimetres(most)} cm` };

  const command =
    part === "width"
      ? call("set-opening", { opening: id, width: length, keeps: ({ start: "end", both: "middle", end: "start" } as const)[moves] })
      : call("move-opening", { opening: id, at: part === "before" ? space.from + length + opening.width / 2 : space.to - length - opening.width / 2 });
  return tryTyped(session, command);
}

/** Whether its height above the floor is worth a setting. Nearly all doors and plain openings stand on a floor at the main height. */
export const hasHeightAbove = (plan: Plan, opening: Opening): boolean =>
  opening.kind === "window" || opening.bottom !== 0 || besideOpening(plan, opening).levels.some(({ height }) => height !== 0);

/** Where along the width of an opening the levels on both sides are compared, the middle first. */
const COMPARED = [0, -0.25, 0.25, -0.45, 0.45];

/** By how much the floor is lower on one side of a door or a plain opening. Missing without a difference, and in windows. */
export function stepIn(plan: Plan, opening: Opening): { readonly lower: Side; readonly by: number } | undefined {
  if (opening.kind === "window" || plan.levels.length === 0) return undefined;
  const { on, faces } = placesOn(plan, opening.wall);
  for (const part of COMPARED) {
    const along = opening.at + part * opening.width;
    const [left, right] = [levelAt(plan, on(along, faces.left - 1)), levelAt(plan, on(along, faces.right + 1))];
    const higher = left && right ? left.height - right.height : 0;
    if (Math.abs(higher) >= 0.5) return { lower: higher > 0 ? "right" : "left", by: Math.abs(higher) };
  }
  return undefined;
}

/** A size in the settings of an opening. */
export type OpeningSetting = "width" | "height" | "aboveFloor";

/** Typing one of them. */
export interface SettingOpening extends Partial<Refused> {
  readonly kind: "opening-setting";
  readonly opening: string;
  readonly setting: OpeningSetting;
  readonly text: string;
  readonly preview: Plan;
  /** Gives the preview when it is sent for real. Missing when there is nothing to change. */
  readonly transaction?: Transaction;
}

export const typeSetting = (session: FloorSession, opening: string, setting: OpeningSetting, text: string): SettingOpening => ({
  kind: "opening-setting",
  opening,
  setting,
  text,
  // A width keeps the middle in place, as in the field on the plan.
  ...(setting === "width" ? trySize(session, opening, "width", text, "both") : tryHeight(session, opening, setting, text)),
});

function tryHeight(session: FloorSession, id: string, setting: "height" | "aboveFloor", text: string): Typed {
  const same = { preview: session.plan };
  const opening = session.plan.openings.get(id);
  const was = setting === "height" ? opening?.height : opening && aboveFloorOf(session.plan, opening);
  if (was === undefined) return same;
  // Below 0 when a level was raised past its lower edge.
  const length = setting === "height" ? readLength(text) : readHeight(text);
  if (length === undefined) return { ...same, reason: NO_LENGTH };
  if (length === Math.round(was)) return same;
  const reason = outside(setting === "height" ? LIMITS.opening : LIMITS.aboveFloor, length);
  return reason ? { ...same, reason } : tryTyped(session, call("set-opening", { opening: id, [setting]: length }));
}

/** Points of a wall by their distance from its start and to the right of its line, and where its two faces are. */
export function placesOn(plan: Plan, id: string) {
  const wall = wallOf(plan, id);
  const start = cornerOf(plan, wall.start);
  const direction = directionOf(plan, wall);
  const across = rightOf(direction);
  const { left, right } = reach(wall);
  const on = (along: number, sideways: number): Point => add(start, add(scale(direction, along), scale(across, sideways)));
  return { on, direction, across, faces: { left: -left, right } } as const;
}

/** Millimetres between a sliding door and its wall, and between the door and the arrow beside it. */
export const SLIDING = { gap: 50, arrow: 90 };
/** Millimetres between the wall and the top of a tilted window. */
export const TILT = 150;

/** How far an opening comes out of its wall, in millimetres. */
export function reachOf(opening: Opening): number {
  if (opening.kind === "plain") return 0;
  const { type, width } = opening;
  switch (type) {
    case "single":
      return width;
    case "double":
      return opening.kind === "window" && opening.alsoTilts ? Math.max(width / 2, TILT) : width / 2;
    case "sliding":
      return SLIDING.gap + SLIDING.arrow + 40;
    case "tilting":
      return TILT;
    case "fixed":
      return 0;
  }
}

/** The side of the wall for the sizes of an opening: where it doesn't open to, or inside the room when nothing opens. */
export function sizesSide(plan: Plan, opening: Opening): Side {
  if (opening.kind !== "plain" && waysOf(opening).opensTo) return opening.opensTo === "right" ? "left" : "right";
  return insideAt(plan, opening) ?? "right";
}

/** The size of the wall that those of an opening replace. */
export function replacedFace(plan: Plan, opening: Opening): Face | undefined {
  const { rooms, outside } = computed(plan);
  return faceAt(plan, [...rooms.map((room) => room.faces), ...outside].flat(), opening, sizesSide(plan, opening));
}
