// The scene of any home is that home, to a millimetre. See SC-003 in spec.md of the 3D view.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { type Floor, type Home, type Point, Session, computed, directionsOf, distanceToSegment, edgesOf, floorOf, underPiece } from "../../../src/core";
import { placesOn } from "../../../src/editor/openings";
import { levelsOf } from "../../../src/editor/solid/levels";
import { type Scene, sceneOf } from "../../../src/editor/solid/scene";
import type { Place } from "../../../src/editor/solid/shapes";
import { act, anyHomeAction, nothingSeen, plans } from "../../core/random-actions";
import { homeWith } from "../../core/build";
import { areaOf, hits, looking, partOf, partsOf, placesIn, shownOf, trianglesOf } from "./reading";

const user = { kind: "user" } as const;
const homes = fc.array(fc.constantFrom(...plans), { minLength: 1, maxLength: 3 }).chain((some) =>
  // Each floor with its own ceiling and thickness, and any of them as the ground floor.
  fc.tuple(fc.nat(), fc.array(fc.tuple(fc.integer({ min: 200, max: 400 }), fc.integer({ min: 10, max: 60 })), { minLength: some.length, maxLength: some.length })).map(([ground, sizes]) => {
    const home = homeWith(some, { ground: `s${(ground % some.length) + 1}` });
    return { ...home, floors: home.floors.map((floor, i) => ({ ...floor, ceiling: (sizes[i]?.[0] ?? 250) * 10, thickness: (sizes[i]?.[1] ?? 30) * 10 })) };
  }),
);

const isNear = (a: Place, b: Place) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= 1;
const areaIn = (points: readonly Point[]) => points.reduce((sum, a, i) => { const b = points[(i + 1) % points.length] ?? a; return sum + (a.x * b.y - a.y * b.x) / 2; }, 0);

/** How often an outline goes round a point, to the right. */
const turnsAround = (points: readonly Point[], p: Point) =>
  points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    if (a.y > p.y === b.y > p.y || a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) < p.x) return sum;
    return sum + (b.y > a.y ? 1 : -1);
  }, 0);

function expectHome(scene: Scene, { plan, ceiling }: Floor, seen: { walls: number; openings: number; pieces: number; levels: number }) {
  for (const part of scene.parts) for (const { places, colours } of [part.faces, part.glass, part.lines]) {
    if (!places.every(Number.isFinite) || !colours.every((value) => value >= 0 && value <= 1)) throw new Error(`${part.key} has no proper numbers.`);
  }

  for (const { wall, points } of computed(plan).walls.values()) {
    seen.walls += 1;
    const part = partOf(scene, `wall ${wall}`);
    const high = part.box.to[1];
    expect(high).toBeGreaterThanOrEqual(ceiling);
    const places = placesIn(part.faces, part.origin);
    for (const { x, y } of points) expect(places.some((place) => isNear(place, [x, high, y]))).toBe(true);

    const triangles = trianglesOf(part);
    const { on, direction, across, faces } = placesOn(plan, wall);
    const start = on(0, 0);
    const [a = 0, b = 0, c = 0, d = 0] = points.map(({ x, y }) => (x - start.x) * direction.x + (y - start.y) * direction.y);
    // Between its ends, which may be slanted.
    const ends = { from: Math.max(a, b), to: Math.min(c, d) };
    const openings = [...plan.openings.values()].filter((opening) => opening.wall === wall);
    const within = openings.map((opening) => ({ ...edgesOf(opening), low: opening.bottom, high: opening.bottom + opening.height }));
    const isInHole = (along: number, up: number) => within.some((hole) => along > hole.from && along < hole.to && up > hole.low && up < hole.high);
    for (const hole of within) {
      seen.openings += 1;
      // A millimetre inside and outside each of its edges, away from its middle, where triangles may meet.
      const [along, up] = [hole.from + (hole.to - hole.from) * 0.37, hole.low + (Math.min(hole.high, high) - hole.low) * 0.41];
      const around: [number, number][] = [
        ...[hole.from - 1, hole.from + 1, hole.to - 1, hole.to + 1].map((place): [number, number] => [place, up]),
        ...[hole.low - 1, hole.low + 1, hole.high - 1, hole.high + 1].map((height): [number, number] => [along, height]),
      ];
      for (const [place, height] of around) {
        // What is under the main height is in another part, and so is what is under a door.
        if (height < 0 || height >= high - 0.5 || place < ends.from || place > ends.to) continue;
        const from = on(place, faces.left - 10);
        const count = hits(triangles, [from.x, height, from.y], [across.x, 0, across.y]).length;
        const isSill = openings.some((opening) => opening.kind !== "window" && height < opening.bottom && place > edgesOf(opening).from && place < edgesOf(opening).to);
        if (isInHole(place, height) || isSill) expect(count, `in the hole at ${place}, ${height}`).toBe(0);
        else expect(count, `in the wall at ${place}, ${height}`).toBeGreaterThan(0);
      }
    }
  }

  for (const piece of plan.pieces.values()) {
    seen.pieces += 1;
    const part = partOf(scene, `piece ${piece.id}`);
    const from = underPiece(plan, piece).height + piece.aboveFloor;
    const places = placesIn(part.faces, part.origin);
    const { across, front } = directionsOf(piece);
    const along = ({ x, y }: Point) => places.map(([px, , py]) => (px - piece.x) * x + (py - piece.y) * y);
    for (const [found, least, most] of [[along(across), -piece.width / 2, piece.width / 2], [along(front), -piece.depth / 2, piece.depth / 2], [places.map(([, up]) => up), from, from + piece.height]] as const) {
      expect(Math.abs(Math.min(...found) - least)).toBeLessThan(1);
      expect(Math.abs(Math.max(...found) - most)).toBeLessThan(1);
    }
  }

  const { all } = levelsOf(plan);
  const floors = partsOf(scene, "floor");
  expect(floors).toHaveLength(all.length);
  for (const [i, level] of all.entries()) {
    seen.levels += 1;
    const flat = trianglesOf(floors[i] ?? partOf(scene, "")).filter((triangle) => looking(triangle)[1] > Math.abs(looking(triangle)[0]) + Math.abs(looking(triangle)[2]));
    for (const place of flat.flat()) expect(Math.abs(place[1] - level.height)).toBeLessThan(0.1);
    const wanted = areaIn(level.outline) - level.holes.reduce((sum, hole) => sum + Math.abs(areaIn(hole)), 0);
    // No more than a millimetre along its edges.
    const around = [level.outline, ...level.holes].flatMap((points) => points.map((a, k) => { const b = points[(k + 1) % points.length] ?? a; return Math.hypot(a.x - b.x, a.y - b.y); })).reduce((sum, long) => sum + long, 0);
    // Where a very sharp corner makes an outline cross itself, what is the wrong way round counts as less than nothing. It isn't drawn.
    expect(flat.reduce((sum, triangle) => sum + areaOf(triangle), 0)).toBeGreaterThanOrEqual(wanted - around);
    const [xs, ys] = [level.outline.map(({ x }) => x), level.outline.map(({ y }) => y)];
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    for (let k = 0; k < 60; k++) {
      // Spread evenly, and never on a round number.
      const p = { x: left + (Math.max(...xs) - left) * ((k * 0.618_034 + 0.123) % 1), y: top + (Math.max(...ys) - top) * ((k + 0.5) / 60) };
      if ([level.outline, ...level.holes].some((points) => points.some((corner, m) => distanceToSegment(p, corner, points[(m + 1) % points.length] ?? corner) < 1))) continue;
      const isIn = turnsAround(level.outline, p) > 0 && level.holes.every((hole) => turnsAround(hole, p) === 0);
      // Two triangles may share the edge that is met.
      expect(hits(flat, [p.x, level.height + 1, p.y], [0, -1, 0]).length > 0).toBe(isIn);
    }
  }
}

/** Each floor lies under the slab and the walls of the next one. Gives how many are there. */
function expectBelow(scene: Scene, home: Home, shown: string): number {
  const ids = home.floors.map(({ id }) => id);
  const [at, ground] = [ids.indexOf(shown), ids.indexOf(home.ground)];
  const wanted = ids.filter((_, i) => i < at && (at < ground || i >= ground)).toReversed();
  expect(partsOf(scene, "below").map(({ key }) => key)).toEqual(wanted.map((id) => `below ${id}`));
  let lies = 0;
  let above = levelsOf(floorOf(home, shown).plan).lowest;
  let lowest = above;
  for (const id of wanted) {
    const floor = home.floors[ids.indexOf(id)];
    if (!floor) throw new Error(`There is no floor ${id}.`);
    lies -= floor.ceiling + floor.thickness;
    const part = partOf(scene, `below ${id}`);
    for (const shape of [part.faces, part.glass]) if (!shape.places.every(Number.isFinite)) throw new Error(`${part.key} has no proper numbers.`);
    // Its floors are where they have to be, and nothing of its walls comes through the floor above.
    const own = levelsOf(floor.plan);
    const ups = placesIn(part.faces, part.origin).map(([, up]) => up);
    for (const { height } of own.all) expect(ups.some((up) => Math.abs(up - lies - height) < 1)).toBe(true);
    // Unless a level of it is higher than its own ceiling, or a piece is.
    if (floor.plan.pieces.size === 0 && ups.length > 0 && own.all.every(({ height }) => height < floor.ceiling)) expect(part.box.to[1]).toBeLessThanOrEqual(above + 0.5);
    above = lies + own.lowest;
    lowest = Math.min(lowest, above);
  }
  expect(scene.box.from[1]).toBeLessThanOrEqual(lowest + 1);
  expect(scene.ground).toBeLessThan(lowest);
  return wanted.length;
}

/** A part that is used again has to be what it would be if it were made now. */
function expectSame(kept: Scene, fresh: Scene) {
  expect(kept.parts.map(({ key }) => key)).toEqual(fresh.parts.map(({ key }) => key));
  expect([kept.box, kept.ground]).toEqual([fresh.box, fresh.ground]);
  for (const [i, part] of kept.parts.entries()) {
    const other = fresh.parts[i];
    if (!other || part === other) continue;
    expect([part.selects, part.walls, part.is]).toEqual([other.selects, other.walls, other.is]);
    for (const of of ["faces", "glass", "lines"] as const) {
      const [a, b] = [placesIn(part[of], part.origin), placesIn(other[of], other.origin)];
      if (a.length !== b.length || !a.every((place, k) => isNear(place, b[k] ?? [NaN, NaN, NaN])) || !part[of].colours.every((value, k) => value === other[of].colours[k])) throw new Error(`${part.key} was kept, but its ${of} changed.`);
    }
  }
}

test("1,000 random homes are drawn as they are, also when parts are used again", { timeout: 120_000 }, async () => {
  const seen = { walls: 0, openings: 0, pieces: 0, levels: 0, below: 0, kept: 0, made: 0 };
  const acted = nothingSeen();
  await fc.assert(
    fc.property(homes, fc.array(anyHomeAction, { minLength: 3, maxLength: 20 }), fc.nat(), (start, actions, which) => {
      const session = new Session(start);
      let before: Scene | undefined;
      const look = (home: Home, isLast = false) => {
        const floor = home.floors[which % home.floors.length];
        if (!floor) return;
        const shown = shownOf(home, floor.id);
        const scene = sceneOf(shown, before);
        const kept = scene.parts.filter((part) => before?.parts.includes(part)).length;
        seen.kept += kept;
        seen.made += scene.parts.length - kept;
        if (isLast) {
          expectSame(scene, sceneOf(shown));
          expectHome(scene, floor, seen);
          seen.below += expectBelow(scene, home, floor.id);
        }
        before = scene;
      };
      look(session.home);
      for (const action of actions) {
        if (action === "undo" || action === "redo") session[action]();
        else if ("edit" in action) {
          const floor = session.on(session.home.floors[action.on % session.home.floors.length]?.id ?? "none");
          const view = {
            get plan() {
              return floor.plan;
            },
            get revision() {
              return session.revision;
            },
            run: floor.run,
            undo: () => session.undo(),
            redo: () => session.redo(),
          };
          act(view, action.edit, acted);
        } else session.run({ commands: [action.floors(session.home)], origin: user });
        look(session.home);
      }
      look(session.home, true);
    }),
    { numRuns: 1_000 },
  );
  // All of it was really there.
  expect(Math.min(seen.walls, seen.openings, seen.pieces, seen.levels, seen.below)).toBeGreaterThan(300);
  expect(seen.kept).toBeGreaterThan(seen.made);
});
