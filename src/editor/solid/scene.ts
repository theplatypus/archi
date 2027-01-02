// All that is drawn of a home, in parts. A part stays the same object as long as nothing that it is made from changes, so that only what is new
// has to be worked out and sent to the graphics card. See "Scene" in data-model.md of the 3D view, and research.md, section 3.
import { type Home, type Opening, type Piece, type Plan, type Point, boxOf, ceilingAbove, computed, contains, cornerOf, coveringsIn, endsOf, liesAt, tooTallIn, underPiece, wallOf } from "../../core";
import { COLOURS, type Tone, inTone, partsOfColour } from "./colours";
import { type Reach, buildCeiling, buildFloor, buildStep, buildStepAbove, edgesAtWalls, levelsOf, reachesOf } from "./levels";
import { type Box, type Place, type Shape, Shaper } from "./shapes";
import { GROUND } from "./viewpoint";
import { type Storey, buildJoint, buildOpening, buildSill, buildWall, linesAround } from "./walls";

export interface Shown {
  readonly home: Home;
  /** The floor that is shown, and its plan and ceiling with what is being typed or pulled. */
  readonly floor: string;
  readonly plan: Plan;
  readonly ceiling: number;
  readonly walls: readonly string[];
  readonly opening?: string | undefined;
  readonly piece?: string | undefined;
}

export type PartKind =
  | "floor"
  | "step"
  | "ceiling"
  | "wall"
  | "joint"
  /** The dark lower end of a wall or a joint, only shown while that fades. */
  | "foot"
  /** What is under the main height of the floor. */
  | "under"
  | "sill"
  | "opening"
  | "piece"
  | "slab"
  | "below"
  | "ground";

export interface Part extends Shape {
  /** Different from that of every other part of the scene. */
  readonly key: string;
  readonly is: PartKind;
  /** What a click on it selects. */
  readonly selects?: { readonly kind: "wall" | "opening" | "piece"; readonly id: string };
  /** The walls that it fades with. A joint fades when all of its walls do. */
  readonly walls?: readonly string[];
}

export interface Scene {
  readonly parts: readonly Part[];
  /** Around the shown floor and those below it, up to the ceiling, without the ground. */
  readonly box: Box;
  /** How high the ground is. */
  readonly ground: number;
}

interface Kept {
  readonly madeFrom: readonly unknown[];
  readonly parts: readonly Part[];
}

const keptOf = new WeakMap<Scene, ReadonlyMap<string, Kept>>();

const isSame = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
const numbersOf = (points: readonly Point[]): number[] => points.flatMap(({ x, y }) => [x, y]);

/** Millimetres between what lies on each other, so that one covers the other. */
const SLAB = { under: 3, thick: 6, belowSunken: 10 };
const GROUND_UNDER = 80;
const SQUARE = 1_000;
/** A corner between fewer walls has nothing to fill. */
const LEAST_JOINT = 1;
/** Around an empty floor. */
const EMPTY = { x: [0, 10_000], y: [0, 8_000] } as const;

/** With the scene from before as `before`, whatever is the same in it is used again. */
export function sceneOf(shown: Shown, before?: Scene): Scene {
  const was = before && keptOf.get(before);
  const now = new Map<string, Kept>();
  /** `madeFrom` has to name all that `make` looks at. */
  const keep = (key: string, madeFrom: readonly unknown[], make: () => readonly Part[]) => {
    const old = was?.get(key);
    now.set(key, old && isSame(old.madeFrom, madeFrom) ? old : { madeFrom, parts: make() });
  };

  const { home, floor, plan } = shown;
  const at = home.floors.findIndex(({ id }) => id === floor);
  const ground = home.floors.findIndex(({ id }) => id === home.ground);
  const { lowest } = levelsOf(plan);
  const shownParts = partsOfShown(shown, keep);

  // Down to the ground, or from a basement to the lowest one. A sunken part above takes its place from the slab.
  const below = home.floors.slice(at >= ground ? ground : 0, Math.max(at, 0)).toReversed();
  let [above, lowestOfAll] = [lowest < 0 ? lowest - SLAB.belowSunken : -SLAB.thick, lowest];
  for (const one of below) {
    const lies = liesAt(home, one.id) - liesAt(home, floor);
    const limit = above - lies;
    keep(`below ${one.id}`, [one.plan, one.ceiling, one.thickness, lies, limit], () => [partOfBelow(one, lies, limit)]);
    const own = levelsOf(one.plan).lowest;
    above = lies + (own < 0 ? own - SLAB.belowSunken : -SLAB.thick);
    lowestOfAll = lies + own;
  }

  const thickness = at > ground ? (home.floors[at - 1]?.thickness ?? 0) : 0;
  const outlines = outsideOf(plan);
  keep("slab", [lowest, thickness, ...outlines.flatMap((points) => [points.length, ...numbersOf(points)])], () => {
    const shape = new Shaper(outlines[0]?.[0] ?? { x: 0, y: 0 });
    for (const points of outlines) shape.block(points, Math.min(lowest - SLAB.under - SLAB.thick, -thickness), lowest - SLAB.under, COLOURS.slab, { lines: thickness > 0 ? "all" : "none", ink: COLOURS.edge });
    return [{ key: "slab", is: "slab", ...shape.done() }];
  });

  const box = boxAround([plan, ...below.map((one) => one.plan)], lowestOfAll, Math.max(shown.ceiling, ...shownParts.highs));
  const up = lowestOfAll - GROUND_UNDER;
  const middle = { x: Math.round((box.from[0] + box.to[0]) / 2 / SQUARE) * SQUARE, y: Math.round((box.from[2] + box.to[2]) / 2 / SQUARE) * SQUARE };
  keep("ground", [middle.x, middle.y, up], () => [groundAround(middle, up)]);

  const scene: Scene = { parts: [...now.values()].flatMap(({ parts }) => parts), box, ground: up };
  keptOf.set(scene, now);
  return scene;
}

type Keep = (key: string, madeFrom: readonly unknown[], make: () => readonly Part[]) => void;

function partsOfShown({ plan, ceiling, walls: chosen, opening: chosenOpening, piece: chosenPiece }: Shown, keep: Keep): { readonly highs: readonly number[] } {
  const { walls, joints } = computed(plan);
  const levels = levelsOf(plan);
  const { lowest, areUneven } = levels;
  const reaches = reachesOf(plan, ceiling);
  const reachOf = (wall: string): Reach => reaches.get(wall) ?? { low: 0, high: ceiling };
  const storey: Storey = { at: 0, lowest, areUneven, isBelow: false };
  const marks = [...coveringsIn(plan), ...tooTallIn({ plan, ceiling })];
  const marked = { piece: new Set(marks.map(({ piece }) => piece)), opening: new Set(marks.map(({ opening }) => opening)) };
  const toneOf = (kind: "piece" | "opening", id: string): Tone => (id === (kind === "piece" ? chosenPiece : chosenOpening) ? "chosen" : marked[kind].has(id) ? "marked" : "usual");

  const named = new Map<string, number>();
  for (const level of levels.all) {
    // After its first corner, so that another room that goes or comes doesn't change it.
    const [{ x, y } = { x: 0, y: 0 }] = level.outline;
    const place = `${x} ${y}`;
    const count = named.get(place) ?? 0;
    named.set(place, count + 1);
    const key = `${place} ${count}`;
    const shape = [level.outline, ...level.holes].flatMap((points) => [points.length, ...numbersOf(points)]);
    const atWalls = areUneven ? edgesAtWalls(level, levels) : [];
    keep(`floor ${key}`, [level.height, ...(areUneven ? [lowest] : []), ...shape, ...atWalls.flatMap(numbersOf)], () => [
      make("floor", key, level.outline[0], (into) => buildFloor(into, level, atWalls, levels)),
    ]);
    keep(`ceiling ${key}`, [ceilingAbove(level, ceiling), ...shape], () => [make("ceiling", key, level.outline[0], (into) => buildCeiling(into, level, ceiling))]);
  }
  for (const [id, sides] of levels.sides) {
    const places = sides.flatMap(({ start, end }) => numbersOf([start, end]));
    keep(`step ${id}`, [...places, ...sides.flatMap(({ left, right }) => [left.height, right.height])], () => [make("step", id, sides[0]?.start, (into) => buildStep(into, sides))]);
    keep(`ceiling step ${id}`, [...places, ...sides.flatMap(({ left, right }) => [ceilingAbove(left, ceiling), ceilingAbove(right, ceiling)])], () => [
      make("ceiling", `step ${id}`, sides[0]?.start, (into) => buildStepAbove(into, sides, ceiling)),
    ]);
  }

  const lines = linesAround(plan);
  const inWall = Map.groupBy(plan.openings.values(), ({ wall }) => wall);
  for (const { wall: id, points } of walls.values()) {
    const wall = wallOf(plan, id);
    const reach = reachOf(id);
    const openings = inWall.get(id) ?? [];
    const around = lines.get(id) ?? [];
    const tone: Tone = chosen.includes(id) ? "chosen" : "usual";
    // What `placesOn` says depends on these. The corners themselves may be new objects in the same place.
    const places = [...numbersOf(endsOf(plan, wall)), wall.thickness, wall.reference];
    const heights = [reach.low, reach.high, lowest, areUneven];
    keep(`wall ${id}`, [tone, ...places, ...heights, ...numbersOf(points), ...numbersOf(around.flat()), ...openings], () => {
      const [from] = points;
      const into = { wall: shaperAt(from), under: shaperAt(from), foot: shaperAt(from) };
      buildWall(into, plan, id, points, around, openings, reach, storey, tone);
      const selects = { kind: "wall", id } as const;
      return [
        { key: `wall ${id}`, is: "wall", selects, walls: [id], ...into.wall.done() },
        { key: `foot ${id}`, is: "foot", selects, walls: [id], ...into.foot.done() },
        ...(lowest < 0 ? [{ key: `under ${id}`, is: "under", selects, ...into.under.done() } as const] : []),
      ];
    });
    for (const opening of openings) {
      const own = toneOf("opening", opening.id);
      const selects = { kind: "opening", id: opening.id } as const;
      const first = cornerOf(plan, wall.start);
      keep(`opening ${opening.id}`, [opening, own, reach.high, ...places], () => [
        { ...make("opening", opening.id, first, (into) => buildOpening(into, plan, opening, reach, storey, own)), selects, walls: [id] },
        ...(isRaised(opening) ? [{ ...make("sill", opening.id, first, (into) => buildSill(into, plan, opening, reach, storey)), selects }] : []),
      ]);
    }
  }

  const beside = Map.groupBy(
    [...plan.walls.values()].flatMap(({ id, start, end }) => [{ id, corner: start }, { id, corner: end }]),
    ({ corner }) => corner,
  );
  for (const { corner, points } of joints.values()) {
    if (!isArea(points)) continue;
    const ids = (beside.get(corner) ?? []).map(({ id }) => id);
    const reach = { low: Math.min(...ids.map((id) => reachOf(id).low)), high: Math.max(...ids.map((id) => reachOf(id).high)) };
    keep(`joint ${corner}`, [reach.low, reach.high, lowest, ...numbersOf(points), ...ids], () => {
      const into = { wall: shaperAt(points[0]), under: shaperAt(points[0]), foot: shaperAt(points[0]) };
      buildJoint(into, points, reach, storey);
      return [
        { key: `joint ${corner}`, is: "joint", walls: ids, ...into.wall.done() },
        { key: `joint foot ${corner}`, is: "foot", walls: ids, ...into.foot.done() },
        ...(lowest < 0 ? [{ key: `joint under ${corner}`, is: "under", ...into.under.done() } as const] : []),
      ];
    });
  }

  for (const piece of plan.pieces.values()) {
    const tone = toneOf("piece", piece.id);
    const { height } = underPiece(plan, piece);
    keep(`piece ${piece.id}`, [piece, height, tone], () => [{ ...make("piece", piece.id, piece, (into) => buildPiece(into, piece, height, tone)), selects: { kind: "piece", id: piece.id } }]);
  }
  return { highs: [...reaches.values()].map(({ high }) => high) };
}

const shaperAt = (place: Point | undefined) => new Shaper(place ?? { x: 0, y: 0 });

function make(is: PartKind, name: string, near: Point | undefined, build: (into: Shaper) => void): Part {
  const into = shaperAt(near);
  build(into);
  return { key: `${is} ${name}`, is, ...into.done() };
}

const isRaised = ({ kind, bottom }: Opening) => kind !== "window" && bottom > 0;

/** Whether some points have something between them, and aren't all on a line. */
function isArea(points: readonly Point[]): boolean {
  const [first] = points;
  return first !== undefined && points.some((a, i) => { const b = points[i + 1]; return b !== undefined && Math.abs((a.x - first.x) * (b.y - first.y) - (a.y - first.y) * (b.x - first.x)) > LEAST_JOINT; });
}

/** As wide, deep and high as it is, without a shape of its own yet. */
function buildPiece(into: Shaper, piece: Piece, stands: number, tone: Tone): void {
  const { fill, ink } = inTone(tone, COLOURS.plain);
  into.block(boxOf(piece), stands + piece.aboveFloor, stands + piece.aboveFloor + piece.height, fill, { ink });
}

/** A whole floor under the shown one, in plain colours, with the slab over it. */
function partOfBelow({ id, plan, ceiling, thickness }: Home["floors"][number], at: number, limit: number): Part {
  const outlines = outsideOf(plan);
  const into = shaperAt(outlines[0]?.[0] ?? [...plan.pieces.values()][0]);
  const levels = levelsOf(plan);
  const reaches = reachesOf(plan, ceiling);
  const storey: Storey = { at, lowest: levels.lowest, areUneven: levels.areUneven, cut: Math.min(ceiling, limit), isBelow: true };
  for (const level of levels.all) buildFloor(into, level, levels.areUneven ? edgesAtWalls(level, levels) : [], levels, at);
  for (const sides of levels.sides.values()) buildStep(into, sides, at);
  const lines = linesAround(plan);
  const inWall = Map.groupBy(plan.openings.values(), ({ wall }) => wall);
  const { walls, joints } = computed(plan);
  for (const { wall, points } of walls.values()) {
    const reach = reaches.get(wall) ?? { low: 0, high: ceiling };
    const openings = inWall.get(wall) ?? [];
    buildWall({ wall: into, under: into }, plan, wall, points, lines.get(wall) ?? [], openings, reach, storey, "usual");
    for (const opening of openings) {
      buildOpening(into, plan, opening, reach, storey, "usual");
      buildSill(into, plan, opening, reach, storey);
    }
  }
  for (const { corner, points } of joints.values()) {
    if (!isArea(points)) continue;
    const beside = [...plan.walls.values()].filter(({ start, end }) => start === corner || end === corner).map((wall) => reaches.get(wall.id)?.low ?? 0);
    buildJoint({ wall: into, under: into }, points, { low: Math.min(...beside), high: ceiling }, storey);
  }
  for (const piece of plan.pieces.values()) buildPiece(into, piece, at + underPiece(plan, piece).height, "usual");
  for (const points of outlines) {
    into.block(points, at + ceiling, at + Math.min(ceiling + thickness - SLAB.thick, limit), COLOURS.slab, { ink: COLOURS.edge });
    if (levels.lowest < 0) into.block(points, at + levels.lowest - SLAB.under - SLAB.thick, at + levels.lowest - SLAB.under, COLOURS.slab, { ink: COLOURS.edge });
  }
  return { key: `below ${id}`, is: "below", ...into.done() };
}

/** Around each group of walls. Those that stand inside a room are on its floor already. */
function outsideOf(plan: Plan): readonly (readonly Point[])[] {
  const { rooms, outside } = computed(plan);
  return outside.flatMap((faces) => {
    const own = new Set(faces.map(({ wall }) => wall));
    const points = faces.flatMap(({ start, end }) => [start, end]);
    const [first] = points;
    return first && !rooms.some((room) => !room.faces.some(({ wall }) => own.has(wall)) && contains(room.outline, first)) ? [points] : [];
  });
}

function boxAround(plans: readonly Plan[], low: number, high: number): Box {
  const points = plans.flatMap((plan) => [...[...computed(plan).walls.values()].flatMap((outline) => outline.points), ...[...plan.pieces.values()].flatMap(boxOf)]);
  let [[x0, x1], [y0, y1]]: [[number, number], [number, number]] = points.length > 0 ? [[Infinity, -Infinity], [Infinity, -Infinity]] : [[...EMPTY.x], [...EMPTY.y]];
  for (const { x, y } of points) {
    [x0, x1] = [Math.min(x0, x), Math.max(x1, x)];
    [y0, y1] = [Math.min(y0, y), Math.max(y1, y)];
  }
  return { from: [x0, low, y0], to: [x1, high, y1] };
}

/** Squares of one metre, which fade into the distance. */
function groundAround({ x, y }: Point, up: number): Part {
  const places: number[] = [];
  const colours: number[] = [];
  const [near, sky] = [partsOfColour(COLOURS.ground), partsOfColour(COLOURS.sky)];
  const corner = (dx: number, dy: number) => {
    const part = Math.max(0, Math.min(1, 1.15 - Math.hypot(dx, dy) / GROUND));
    places.push(dx, 0, dy);
    colours.push(...[0, 1, 2].map((i) => (near[i] ?? 0) * part + (sky[i] ?? 0) * (1 - part)));
  };
  const long = 5 * SQUARE;
  for (let across = -GROUND; across <= GROUND; across += SQUARE) {
    for (let along = -GROUND; along < GROUND; along += long) {
      corner(across, along);
      corner(across, along + long);
      corner(along, across);
      corner(along + long, across);
    }
  }
  const nothing = { places: new Float32Array(), colours: new Float32Array() };
  const box: Box = { from: [x - GROUND, up, y - GROUND], to: [x + GROUND, up, y + GROUND] };
  return { key: "ground", is: "ground", origin: [x, up, y] satisfies Place, faces: nothing, glass: nothing, lines: { places: new Float32Array(places), colours: new Float32Array(colours) }, box };
}
