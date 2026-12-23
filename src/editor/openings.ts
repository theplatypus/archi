// Placing, sliding and widening doors, windows and plain openings, and where their sizes go. As in modes.ts, each preview is a dry run of the
// session.
import {
  type Face,
  LIMITS,
  type Opening,
  type Plan,
  type Point,
  type Session,
  type Transaction,
  USUAL_SIZES,
  add,
  call,
  computed,
  cornerOf,
  directionOf,
  distanceAlong,
  edgesOf,
  reach,
  rightOf,
  scale,
  spaceOf,
  wallOf,
} from "../core";
import { type Refused, tryOut } from "./modes";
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
export function aimOpening(session: Session, { openingKind }: Placing, pointer: Point, { within, touching }: { within: number; touching: number }): Placing {
  const aiming: Placing = { ...startPlacing(openingKind), pointer };
  const near = wallNear(session.plan, pointer, touching);
  if (!near) return aiming;
  const { wall, along, side } = near;
  const landing = landOpening(session.plan, wall, USUAL_SIZES[openingKind].width, along, within);
  if (!landing) return { ...aiming, reason: NO_SPACE[openingKind] };
  const { position: at, guides } = landing;
  const tried = tryOut(session, call("place-opening", { wall, at, kind: openingKind, ...(openingKind === "door" ? { opensTo: side } : {}) }));
  if (!tried.ok) return { ...aiming, ...tried.refused };
  const { preview, transaction } = tried;
  const opening = [...preview.openings.keys()].find((id) => !session.plan.openings.has(id));
  return opening === undefined ? aiming : { ...aiming, guides, place: { opening, preview, transaction } };
}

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
  /** The wall where it is now, and the side to which a door opens there. */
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

const sideOf = (opening: Opening): Side | undefined => (opening.kind === "door" ? opening.opensTo : undefined);

/** How far the pointer has to be from the wall of an opening, and how near to another one, to move it there. */
interface Leaving {
  readonly leaving: number;
  readonly joining: number;
}

/** Moves the opening as close to the pointer as there is space. `within` is the reach of the middle, 0 for none. */
export function slide(session: Session, mode: Sliding, pointer: Point, reach: Leaving & { readonly within: number }): Sliding {
  const { plan } = session;
  const opening = plan.openings.get(mode.opening);
  if (!opening) return mode;
  const goTo = (wall: string, side: Side | undefined): Sliding | undefined => {
    const isOwn = wall === opening.wall;
    const wanted = seenFrom(plan, wall, pointer).along - (isOwn ? mode.held : 0);
    const landing = landOpening(plan, wall, opening.width, wanted, reach.within, opening.id);
    if (!landing) return undefined;
    const opensTo = isOwn ? sideOf(opening) : side;
    const tried = tryOut(session, call("move-opening", { opening: opening.id, wall, at: landing.position, ...(opensTo ? { opensTo } : {}) }));
    if (!tried.ok) return undefined;
    return { ...mode, wall, side: opensTo, preview: tried.preview, transaction: tried.transaction, guides: landing.guides };
  };
  const next = nextWall(plan, mode.wall, pointer, reach);
  const moved = next && goTo(next.wall, opening.kind === "door" ? next.side : undefined);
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
export function widen(session: Session, mode: Widening, pointer: Point): Widening {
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

export type Side = "left" | "right";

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

/** The side of the wall for the sizes of an opening: where a door doesn't open to, or inside the room for the others. */
export function sizesSide(plan: Plan, opening: Opening): Side {
  if (opening.kind === "door") return opening.opensTo === "right" ? "left" : "right";
  const hasRoom = (side: Side) => computed(plan).rooms.some(({ faces }) => faceAt(plan, faces, opening, side));
  return hasRoom("left") && !hasRoom("right") ? "left" : "right";
}

/** The size of the wall that those of an opening replace. */
export function replacedFace(plan: Plan, opening: Opening): Face | undefined {
  const { rooms, outside } = computed(plan);
  return faceAt(plan, [...rooms.map((room) => room.faces), ...outside].flat(), opening, sizesSide(plan, opening));
}

function faceAt(plan: Plan, faces: readonly Face[], { wall: id, at }: Opening, side: Side): Face | undefined {
  const wall = wallOf(plan, id);
  return faces.find((face) => {
    if (face.wall !== id || face.side !== side) return false;
    const [a, b] = [distanceAlong(plan, wall, face.start), distanceAlong(plan, wall, face.end)];
    return at > Math.min(a, b) && at < Math.max(a, b);
  });
}
