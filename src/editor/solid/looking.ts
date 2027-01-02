// What is seen from a viewpoint: which walls are in the way, how much is left of them, and what is under the pointer.
// See research.md of the 3D view, sections 5 and 6.
import { type Plan, type Point, add, computed, contains, directionOf, dot, endsOf, levelAt, levelsIn, rightOf, scale } from "../../core";
import type { Part } from "./scene";
import { holeOf } from "./places";
import type { Corners, Place } from "./shapes";
import { type Camera, atHeight, rayAt } from "./viewpoint";

interface Standing {
  readonly id: string;
  readonly middle: Point;
  /** Towards its right side. */
  readonly across: Point;
  /** Whether there is a room on each side. */
  readonly right: boolean;
  readonly left: boolean;
}

/** From here up, in millimetres, the eye looks over a wall. */
const LOW = 1_000;
/** How much one has to look across a wall before it is in the way. An outer wall hides more than it shows, so it fades sooner. */
const ACROSS = { outer: 0.16, between: 0.32, kept: 0.05 };

const known = new WeakMap<Plan, readonly Standing[]>();

function standingIn(plan: Plan): readonly Standing[] {
  let found = known.get(plan);
  if (!found) {
    const { rooms, outside } = computed(plan);
    // Walls that stand free in a room have that room around them.
    const free = outside.filter((group) => {
      const own = new Set(group.map(({ wall }) => wall));
      return group.some(({ start }) => rooms.some((room) => !room.faces.some(({ wall }) => own.has(wall)) && contains(room.outline, start)));
    });
    const faces = new Set([...rooms.map((room) => room.faces), ...free].flat().map(({ wall, side }) => `${side} ${wall}`));
    found = [...plan.walls.values()].map((wall) => {
      const [start, end] = endsOf(plan, wall);
      return { id: wall.id, middle: scale(add(start, end), 0.5), across: rightOf(directionOf(plan, wall)), right: faces.has(`right ${wall.id}`), left: faces.has(`left ${wall.id}`) };
    });
    known.set(plan, found);
  }
  return found;
}

/** The walls between the eye and a room. `were` are those of just before, which stay a little longer, so that none flickers. */
export function wallsInTheWay(plan: Plan, [x, up, y]: Place, were: ReadonlySet<string> = new Set()): ReadonlySet<string> {
  const found = standingIn(plan).filter(({ id, middle, across, right, left }) => {
    const to = { x: x - middle.x, y: y - middle.y };
    const seen = dot(across, to) / Math.hypot(to.x, to.y, up - LOW);
    const [near, far] = seen > 0 ? [right, left] : [left, right];
    return far && Math.abs(seen) > (near ? ACROSS.between : ACROSS.outer) - (were.has(id) ? ACROSS.kept : 0);
  });
  return new Set(found.map(({ id }) => id));
}

/** How much is seen of each, from 0 to 1. */
interface Opacity {
  readonly faces: number;
  readonly lines: number;
  readonly glass: number;
}

const GLASS = 0.34;
const WHOLE: Opacity = { faces: 1, lines: 1, glass: GLASS };
/** Above this, a wall counts as there. */
const THERE = 0.99;

/** How much is left of a part, when `leftOf` tells it of each wall. Nothing for what isn't drawn at all. */
export function opacityOf({ is, walls = [] }: Part, leftOf: (wall: string) => number, hasCeiling: boolean): Opacity | undefined {
  if (is === "ceiling") return hasCeiling ? WHOLE : undefined;
  const left = walls.length === 0 ? 1 : Math.max(...walls.map(leftOf));
  if (is === "foot") return left > THERE ? undefined : WHOLE;
  return left > THERE ? WHOLE : { faces: 0.05 + 0.95 * left * left, lines: 0.6 + 0.4 * left, glass: GLASS * (0.35 + 0.65 * left) };
}

/** What the user sees. */
export interface Sight {
  readonly scene: { readonly parts: readonly Part[] };
  readonly plan: Plan;
  readonly ceiling: number;
  readonly camera: Camera;
  /** The walls that are mostly faded. */
  readonly faded: ReadonlySet<string>;
  readonly hasCeiling: boolean;
}

const isFaded = ({ walls = [] }: Part, { faded }: Sight) => walls.length > 0 && walls.every((id) => faded.has(id));

/** Whether a part can be seen and clicked. What is left of a faded wall lets the pointer through. */
function isThere(part: Part, sight: Sight): boolean {
  if (part.is === "ground" || (part.is === "ceiling" && !sight.hasCeiling)) return false;
  return part.is === "foot" ? isFaded(part, sight) : !isFaded(part, sight);
}

/** Millimetres by which the hole of an opening may be behind what is in it. */
const IN_HOLE = 10;

/** What a click at a point of the screen selects: what is seen there. A hole counts as its opening, unless there is furniture behind it. */
export function thingAt(sight: Sight, at: Point): Part["selects"] {
  const ray = { from: sight.camera.eye, along: rayAt(sight.camera, at) };
  let [near, found]: [number, Part | undefined] = [Infinity, undefined];
  for (const part of sight.scene.parts) {
    if (!isThere(part, sight)) continue;
    const far = meets(part, ray);
    if (far < near) [near, found] = [far, part];
  }
  let [nearest, hole]: [number, string | undefined] = [Infinity, undefined];
  for (const opening of sight.plan.openings.values()) {
    const far = throughHole(sight, opening.id, ray);
    if (far < nearest) [nearest, hole] = [far, opening.id];
  }
  const opening = sight.plan.openings.get(hole ?? "");
  if (!opening || nearest > near + IN_HOLE) return found?.selects;
  const isOpen = opening.kind !== "window" || sight.faded.has(opening.wall);
  return isOpen && found?.is === "piece" ? found.selects : { kind: "opening", id: opening.id };
}

/** The place on the floor of a room under a point of the screen, whatever stands in front of it. The higher one, where two levels are. */
export function floorAt(plan: Plan, camera: Camera, at: Point): Point | undefined {
  const heights = [...new Set(levelsIn(plan).map(({ height }) => height))].sort((a, b) => b - a);
  for (const height of heights) {
    const place = atHeight(camera, at, height);
    if (place && levelAt(plan, place)?.height === height) return place;
  }
  return undefined;
}

/** Whether nothing stands in front of a place: no furniture, and no wall that hasn't faded. */
export function isSeen(sight: Sight, { x, y, far }: Point & { readonly far: number }): boolean {
  const ray = { from: sight.camera.eye, along: rayAt(sight.camera, { x, y }) };
  return !sight.scene.parts.some((part) => (part.is === "piece" || ((part.is === "wall" || part.is === "joint") && !isFaded(part, sight))) && meets(part, ray) < far * 0.99);
}

function throughHole({ plan, ceiling }: Sight, id: string, ray: Ray): number {
  return Math.min(
    ...(["left", "right"] as const).map((face) => {
      const [a, b, c, d] = holeOf(plan, ceiling, id, face);
      return nearestOf({ places: new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]) }, ray.from, ray.along);
    }),
  );
}

/** From an eye, in a direction. */
interface Ray {
  readonly from: Place;
  readonly along: Place;
}

/** How far along a ray a part is, as a multiple of its direction. Infinity when the ray misses it. */
function meets({ box, origin, faces, glass }: Part, ray: Ray): number {
  // What is flat has no room between its two sides, so they are moved apart a little.
  let [near, far] = [0, Infinity];
  for (const i of [0, 1, 2] as const) {
    const [a, b] = [(box.from[i] - 1 - ray.from[i]) / ray.along[i], (box.to[i] + 1 - ray.from[i]) / ray.along[i]];
    if (Number.isNaN(a) || Number.isNaN(b)) continue;
    [near, far] = [Math.max(near, Math.min(a, b)), Math.min(far, Math.max(a, b))];
  }
  if (near > far) return Infinity;
  const from: Place = [ray.from[0] - origin[0], ray.from[1] - origin[1], ray.from[2] - origin[2]];
  return Math.min(nearestOf(faces, from, ray.along), nearestOf(glass, from, ray.along));
}

function nearestOf({ places }: Pick<Corners, "places">, [fx, fu, fy]: Place, [dx, du, dy]: Place): number {
  let least = Infinity;
  const at = (i: number) => places[i] ?? 0;
  for (let i = 0; i < places.length; i += 9) {
    const [ax, au, ay] = [at(i), at(i + 1), at(i + 2)];
    const [px, pu, py] = [at(i + 3) - ax, at(i + 4) - au, at(i + 5) - ay];
    const [qx, qu, qy] = [at(i + 6) - ax, at(i + 7) - au, at(i + 8) - ay];
    const [hx, hu, hy] = [du * qy - dy * qu, dy * qx - dx * qy, dx * qu - du * qx];
    const k = px * hx + pu * hu + py * hy;
    if (Math.abs(k) < 1e-9) continue;
    const [sx, su, sy] = [fx - ax, fu - au, fy - ay];
    const u = (sx * hx + su * hu + sy * hy) / k;
    if (u < 0 || u > 1) continue;
    const [gx, gu, gy] = [su * py - sy * pu, sy * px - sx * py, sx * pu - su * px];
    const v = (dx * gx + du * gu + dy * gy) / k;
    if (v < 0 || u + v > 1) continue;
    const far = (qx * gx + qu * gu + qy * gy) / k;
    if (far > 0 && far < least) least = far;
  }
  return least;
}
