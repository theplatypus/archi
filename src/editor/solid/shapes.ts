// Blocks and faces as triangles and lines with their colours. Knows nothing of homes. See contracts/shapes.md of the 3D view.
import { type Point, cross, distance, subtract } from "../../core";
import { type Colour, partsOfColour } from "./colours";

/** A place in the home, in millimetres: x and y as on the plan, and how high it is in between. So the three are right-handed, as graphics expect. */
export type Place = readonly [x: number, up: number, y: number];

/** Corners in a row, three numbers each, from the origin of their shape. Three corners make a triangle, and two a line. */
export interface Corners {
  readonly places: Float32Array;
  /** Red, green and blue from 0 to 1, with the light already in them. */
  readonly colours: Float32Array;
}

export interface Box {
  readonly from: Place;
  readonly to: Place;
}

export interface Shape {
  /** Near the shape, so that its corners stay exact however far away the home is drawn. */
  readonly origin: Place;
  /** Triangles. Seen from outside, their corners turn left. */
  readonly faces: Corners;
  /** Triangles that are seen through. */
  readonly glass: Corners;
  readonly lines: Corners;
  readonly box: Box;
}

/** Shorter than this, in millimetres, nothing is drawn. */
const LEAST = 0.01;

/** From above, and a little from the left and the front. */
const LIGHT = { base: 0.88, above: 0.1, beside: 0.09, from: [-0.5, 0.3, 0.75] } as const;
const FROM = Math.hypot(...LIGHT.from);

/** How bright a face is that looks in this direction. */
const lightOn = ([x, up, y]: Place): number => Math.min(1, LIGHT.base + LIGHT.above * up + (LIGHT.beside * (x * LIGHT.from[0] + up * LIGHT.from[1] + y * LIGHT.from[2])) / FROM);

/** The direction in which a triangle looks, or nothing for one without an area. */
function facing([ax, au, ay]: Place, [bx, bu, by]: Place, [cx, cu, cy]: Place): Place | undefined {
  const [px, pu, py, qx, qu, qy] = [bx - ax, bu - au, by - ay, cx - ax, cu - au, cy - ay];
  const [x, up, y] = [pu * qy - py * qu, py * qx - px * qy, px * qu - pu * qx];
  const size = Math.hypot(x, up, y);
  return size < LEAST * LEAST ? undefined : [x / size, up / size, y / size];
}

type Triangle = readonly [Point, Point, Point];

const isBulging = (points: readonly Point[]): boolean =>
  points.every((b, i) => {
    const [a, c] = [points.at(i - 1) ?? b, points[(i + 1) % points.length] ?? b];
    return cross(subtract(b, a), subtract(c, b)) >= 0;
  });

const areaOf = (points: readonly Point[]): number => points.reduce((sum, a, i) => sum + cross(a, points[(i + 1) % points.length] ?? a), 0) / 2;

interface Edge {
  readonly start: Point;
  readonly end: Point;
  /** 0 for the outline, then one for each hole. */
  readonly of: number;
}

const edgesOf = (points: readonly Point[], of: number): Edge[] => points.map((start, i) => ({ start, end: points[(i + 1) % points.length] ?? start, of }));
const isLevel = ({ start, end }: Edge) => start.y === end.y;
const acrossAt = ({ start, end }: Edge, y: number) => start.x + ((end.x - start.x) * (y - start.y)) / (end.y - start.y);

/** How far down two edges cross each other. */
function crossing(a: Edge, b: Edge): number[] {
  const [d, e, between] = [subtract(a.end, a.start), subtract(b.end, b.start), subtract(b.start, a.start)];
  const k = cross(d, e);
  if (Math.abs(k) < 1e-9) return [];
  const [t, u] = [cross(between, e) / k, cross(between, d) / k];
  return t > 0 && t < 1 && u > 0 && u < 1 ? [a.start.y + d.y * t] : [];
}

/**
 * Triangles that fill an outline, without its holes. It is cut into strips at every corner, which also works when its sides cross, as around rooms
 * with a very sharp angle. What such an outline surrounds the wrong way round is only filled when `isEither`.
 */
export function fill(outline: readonly Point[], holes: readonly (readonly Point[])[] = [], isEither = false): Triangle[] {
  const [first] = outline;
  if (!first) return [];
  if (holes.length === 0 && isBulging(outline)) return outline.slice(2).map((c, i) => [first, outline[i + 1] ?? c, c]);
  const edges = [outline, ...holes].flatMap(edgesOf).filter((edge) => !isLevel(edge));
  const crossings = edges.flatMap((a, i) => edges.slice(i + 1).flatMap((b) => crossing(a, b)));
  const stops = [...new Set([...edges.flatMap(({ start, end }) => [start.y, end.y]), ...crossings])].sort((a, b) => a - b);
  return stops.slice(1).flatMap((bottom, i): Triangle[] => {
    const top = stops[i] ?? bottom;
    if (bottom - top < LEAST) return [];
    const middle = (top + bottom) / 2;
    const cut = edges.filter(({ start, end }) => start.y > middle !== end.y > middle).sort((a, b) => acrossAt(a, middle) - acrossAt(b, middle));
    const found: Triangle[] = [];
    const within = new Set<number>();
    let turns = 0;
    let left: Edge | undefined;
    for (const edge of cut) {
      if (edge.of === 0) turns += edge.start.y > edge.end.y ? 1 : -1;
      else if (!within.delete(edge.of)) within.add(edge.of);
      const isInside = within.size === 0 && (isEither ? turns !== 0 : turns > 0);
      if (isInside) left ??= edge;
      else if (left) {
        const [a, b, c, d] = [
          { x: acrossAt(left, top), y: top },
          { x: acrossAt(edge, top), y: top },
          { x: acrossAt(edge, bottom), y: bottom },
          { x: acrossAt(left, bottom), y: bottom },
        ];
        if (b.x - a.x > LEAST) found.push([a, b, c]);
        if (c.x - d.x > LEAST) found.push([a, c, d]);
        left = undefined;
      }
    }
    return found;
  });
}

interface BlockLook {
  /** Of its top, when it isn't that of its sides. */
  readonly top?: Colour;
  /** Its edges: all of them, only the level ones as around something round, or none. */
  readonly lines?: "all" | "level" | "none";
  readonly ink?: Colour;
  /** Whether it is seen through. */
  readonly isGlass?: boolean;
}

/** Collects what belongs to one shape. */
export class Shaper {
  readonly #origin: Place;
  readonly #faces = { places: [] as number[], colours: [] as number[] };
  readonly #glass = { places: [] as number[], colours: [] as number[] };
  readonly #lines = { places: [] as number[], colours: [] as number[] };

  constructor({ x, y }: Point, up = 0) {
    this.#origin = [Math.round(x), Math.round(up), Math.round(y)];
  }

  #corner(into: { places: number[]; colours: number[] }, place: Place, colour: readonly [number, number, number], light: number): void {
    for (const i of [0, 1, 2] as const) {
      into.places.push(place[i] - this.#origin[i]);
      into.colours.push(colour[i] * light);
    }
  }

  /** A flat face without hollows. Seen from the side where it looks, its corners turn left. */
  face(corners: readonly Place[], colour: Colour, isGlass = false): void {
    const [a] = corners;
    const parts = partsOfColour(colour);
    for (let i = 2; i < corners.length; i++) {
      const [b, c] = [corners[i - 1], corners[i]];
      const direction = a && b && c && facing(a, b, c);
      if (!direction) continue;
      for (const place of [a, b, c]) this.#corner(isGlass ? this.#glass : this.#faces, place, parts, lightOn(direction));
    }
  }

  line([ax, au, ay]: Place, [bx, bu, by]: Place, colour: Colour): void {
    if (Math.hypot(ax - bx, au - bu, ay - by) < LEAST) return;
    const parts = partsOfColour(colour);
    this.#corner(this.#lines, [ax, au, ay], parts, 1);
    this.#corner(this.#lines, [bx, bu, by], parts, 1);
  }

  /** Lines from each place to the next, and back to the first one. */
  around(places: readonly Place[], colour: Colour): void {
    for (const [i, place] of places.entries()) this.line(place, places[(i + 1) % places.length] ?? place, colour);
  }

  /** A level face that looks up or down. */
  level(triangles: readonly Triangle[], up: number, looks: "up" | "down", colour: Colour, isGlass = false): void {
    for (const [a, b, c] of triangles) {
      const [first, last] = looks === "up" ? [c, a] : [a, c];
      this.face([[first.x, up, first.y], [b.x, up, b.y], [last.x, up, last.y]], colour, isGlass);
    }
  }

  /** An upright block over an outline, whichever way round its points are. */
  block(outline: readonly Point[], from: number, to: number, colour: Colour, { top = colour, lines = "all", ink = colour, isGlass = false }: BlockLook = {}): void {
    if (to - from < LEAST) return;
    const points = areaOf(outline) < 0 ? outline.toReversed() : outline;
    const triangles = fill(points, [], true);
    this.level(triangles, to, "up", top, isGlass);
    this.level(triangles, from, "down", colour, isGlass);
    for (const [i, a] of points.entries()) {
      const b = points[(i + 1) % points.length] ?? a;
      if (distance(a, b) < LEAST) continue;
      const [lowA, lowB, highA, highB]: Place[] = [[a.x, from, a.y], [b.x, from, b.y], [a.x, to, a.y], [b.x, to, b.y]] as const;
      if (!lowA || !lowB || !highA || !highB) continue;
      this.face([lowB, lowA, highA, highB], colour, isGlass);
      if (lines === "none") continue;
      this.line(highA, highB, ink);
      this.line(lowA, lowB, ink);
      if (lines === "all") this.line(lowA, highA, ink);
    }
  }

  done(): Shape {
    const [from, to]: [number[], number[]] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (const { places } of [this.#faces, this.#glass, this.#lines]) {
      for (const [i, value] of places.entries()) {
        const k = i % 3;
        if (value < (from[k] ?? 0)) from[k] = value;
        if (value > (to[k] ?? 0)) to[k] = value;
      }
    }
    const [x, up, y] = this.#origin;
    const placed = ([a = 0, b = 0, c = 0]: number[]): Place => (Number.isFinite(a) ? [a + x, b + up, c + y] : this.#origin);
    const packed = ({ places, colours }: { places: number[]; colours: number[] }): Corners => ({ places: new Float32Array(places), colours: new Float32Array(colours) });
    return { origin: this.#origin, faces: packed(this.#faces), glass: packed(this.#glass), lines: packed(this.#lines), box: { from: placed(from), to: placed(to) } };
  }
}
