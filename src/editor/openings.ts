// Placing doors, windows and plain openings, and where their sizes go. As in modes.ts, each preview is a dry run of the
// session.
import {
  type Face,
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
  reach,
  rightOf,
  scale,
  wallOf,
} from "../core";
import { type Refused, tryOut } from "./modes";
import { type Guide, landOpening, wallNear } from "./snapping";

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
