// The three arrows of the selected piece: where they are on screen, and how far along one the pointer is. They keep their size there, and lie over
// everything else. See "Pointer, outside" in contracts/editor.md of the 3D view.
import { type Plan, type Point, directionsOf, distance, roomAround, wallUnder } from "../../core";
import type { PullAxis } from "../pulling";
import { topOfPiece } from "./places";
import type { Place } from "./shapes";
import { type Camera, dot, minus, plus, rayAt, times, toScreen } from "./viewpoint";

/** Pixels. */
const LONG = 88;
const SHORTEST = 20;
const TAKEN = 11;
/** Parts of its length where the line begins, and until where the head can be taken. */
const STARTS = 0.2;
const ENDS = 1.12;
/** An arrow closer to the one that goes up than this, as the cosine of the angle on screen, would lie over it. */
const ALIKE = 0.9;
/** How far, in millimetres, there has to be space for an arrow to point that way. */
const SPACE = 150;
/** Closer to the eye than this, there are no arrows. */
const NEAREST = 300;
/** Further along than this, or looking along the line more than this, the pointer isn't at a place of it. */
const FURTHEST = 100_000;
const ALONG = 1e-3;

/** The side to which each arrow points: 1 for the right and the front of the piece. */
export type Ways = Partial<Record<PullAxis, 1 | -1>>;

export interface Arrow {
  readonly axis: PullAxis;
  readonly way: 1 | -1;
  /** In the home, 1 long, and the place through which it goes. */
  readonly direction: Place;
  readonly through: Place;
  /** On screen. */
  readonly start: Point;
  readonly tip: Point;
}

/** `ways` is where they pointed last, which they keep if they can. `held` is the one being pulled: it stays alone, and never turns. */
export function arrowsOf(camera: Camera, plan: Plan, id: string, ways: Ways = {}, held?: PullAxis): readonly Arrow[] {
  const piece = plan.pieces.get(id);
  if (!piece) return [];
  const through = topOfPiece(plan, id);
  const at = toScreen(camera, through);
  if (at.far < NEAREST) return [];
  const long = (LONG * at.far) / camera.focal;
  const { across, front } = directionsOf(piece);
  const up: Place = [0, 1, 0];
  const [width, depth]: readonly Place[] = [[across.x, 0, across.y], [front.x, 0, front.y]];
  const upwards = onScreen(camera, through, up, long);
  const isHoused = roomAround(plan, piece) !== undefined;

  const isOpen = ([x, , y]: Place) => {
    const place = { x: piece.x + x * SPACE, y: piece.y + y * SPACE };
    return wallUnder(plan, { ...piece, ...place }) === undefined && (!isHoused || roomAround(plan, place) !== undefined);
  };
  /** Over the one that goes up. */
  const isOver = (direction: Place) => {
    const aside = onScreen(camera, through, direction, long);
    const [a, b] = [Math.hypot(aside.x, aside.y), Math.hypot(upwards.x, upwards.y)];
    return b > SHORTEST && a > 0 && (aside.x * upwards.x + aside.y * upwards.y) / (a * b) > ALIKE;
  };
  const wayOf = (axis: PullAxis, direction: Place): 1 | -1 => {
    const last = ways[axis];
    if (axis === "up") return 1;
    if (held === axis) return last ?? 1;
    const turned = (way: 1 | -1) => times(direction, way);
    if (last && isOpen(turned(last)) && !isOver(turned(last))) return last;
    const near = dot(direction, camera.ahead) > 0.05 ? -1 : 1;
    const other = near === 1 ? -1 : 1;
    return !isOpen(turned(near)) && isOpen(turned(other)) && !isOver(turned(other)) ? other : near;
  };
  const axes: readonly (readonly [PullAxis, Place | undefined])[] = [["width", width], ["depth", depth], ["up", up]];
  return axes.flatMap(([axis, direction]) => {
    if (!direction || (held && held !== axis)) return [];
    const way = wayOf(axis, direction);
    const towards = times(direction, way);
    const [start, tip] = [STARTS, 1].map((part) => toScreen(camera, plus(through, times(towards, long * part))));
    return start && tip && tip.far > 0 && distance(start, tip) >= SHORTEST ? [{ axis, way, direction: towards, through, start, tip }] : [];
  });
}

function onScreen(camera: Camera, from: Place, direction: Place, long: number): Point {
  const [a, b] = [toScreen(camera, from), toScreen(camera, plus(from, times(direction, long)))];
  return { x: b.x - a.x, y: b.y - a.y };
}

/** The arrow that a press at this point takes: the nearest one within reach. */
export function arrowAt(arrows: readonly Arrow[], p: Point): Arrow | undefined {
  let [best, least]: [Arrow | undefined, number] = [undefined, TAKEN];
  for (const arrow of arrows) {
    const { start, tip } = arrow;
    const [x, y] = [tip.x - start.x, tip.y - start.y];
    const part = Math.max(0, Math.min(ENDS, ((p.x - start.x) * x + (p.y - start.y) * y) / (x * x + y * y)));
    const away = distance(p, { x: start.x + x * part, y: start.y + y * part });
    if (away < least) [best, least] = [arrow, away];
  }
  return best;
}

/** How far along a line through a place the pointer is: at its point nearest to what is under the pointer. Nothing beyond the horizon, or when one looks along the line. */
export function alongLine(camera: Camera, p: Point, through: Place, direction: Place): number | undefined {
  const ray = rayAt(camera, p);
  const from = minus(through, camera.eye);
  const [b, c, d, e] = [dot(direction, ray), dot(ray, ray), dot(direction, from), dot(ray, from)];
  const k = c - b * b;
  if (k < ALONG * c) return undefined;
  const far = (b * e - c * d) / k;
  return (e - b * d) / k > 0 && Math.abs(far) < FURTHEST ? far : undefined;
}
