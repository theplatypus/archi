// What is seen from a viewpoint. See research.md of the 3D view, sections 5 and 6.
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Plan, homeOf } from "../../../src/core";
import { type Sight, floorAt, isSeen, opacityOf, thingAt, wallsInTheWay } from "../../../src/editor/solid/looking";
import type { Part } from "../../../src/editor/solid/scene";
import type { Place } from "../../../src/editor/solid/shapes";
import { cameraOutside, fitOutside, rayAt, toScreen } from "../../../src/editor/solid/viewpoint";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLevels, withOpening, withPiece, withStep, withWall } from "../../core/build";
import { hits, partOf, partsOf, sceneOfPlan, trianglesOf } from "./reading";

const size = { width: 1_280, height: 800 };
const plan = withOpening(partitioned(), "o", BOTTOM, 3_000);
const scene = sceneOfPlan(homeOf(plan));
const eyeFrom = (turn: number, tilt = 48) => cameraOutside({ ...fitOutside(scene.box, size), turn, tilt }, size).eye;
const from = (turn: number, tilt?: number, given: Plan = plan) => [...wallsInTheWay(given, eyeFrom(turn, tilt))].toSorted();

describe("walls in the way", () => {
  test("are the outer ones on the near side", () => {
    expect(from(0)).toEqual([BOTTOM]);
    expect(from(90)).toEqual([LEFT, "p"].toSorted());
    expect(from(180)).toEqual([TOP]);
    expect(from(270)).toEqual([RIGHT, "p"].toSorted());
    expect(from(45, 30)).toEqual([BOTTOM, LEFT, "p"].toSorted());
  });

  test("are none from straight above", () => expect(from(0, 89.5)).toEqual([]));

  test("are never those without a room behind them", () => {
    // Three walls that enclose nothing.
    const open: Plan = { ...rectangle, walls: new Map([...rectangle.walls].filter(([id]) => id !== TOP)) };
    for (const turn of [0, 90, 180, 270]) expect(from(turn, 20, open)).toEqual([]);
  });

  test("a wall that stands free in a room is in the way from both sides", () => {
    const free = withWall(rectangle, "f", [3_000, 4_000], [7_000, 4_000], { thickness: 70 });
    expect(from(0, 30, free)).toContain("f");
    expect(from(180, 30, free)).toContain("f");
  });

  test("a room inside another one is seen into, from every side", () => {
    const inner = [["a", [3_000, 3_000], [7_000, 3_000]], ["b", "a-b", [7_000, 6_000]], ["c", "b-b", [3_000, 6_000]], ["d", "c-b", "a-a"]] as const;
    const nested = inner.reduce((so, [id, start, end]) => withWall(so, id, start, end), rectangle);
    for (const [turn, near, far] of [[0, "c", "a"], [90, "d", "b"], [180, "a", "c"], [270, "b", "d"]] as const) {
      const found = from(turn, 30, nested);
      expect(found).toContain(near);
      // The far one has the larger room behind it, so it is in the way of that.
      expect(found).toContain(far);
    }
  });

  test("don't flicker: one that fades stays so a little longer", () => {
    // Turns slowly until the bottom wall isn't in the way any more, then back by less than the margin.
    let were: ReadonlySet<string> = wallsInTheWay(plan, eyeFrom(0));
    const changes: number[] = [];
    for (let i = 0; i < 400; i++) {
      // Around the limit, to and fro by half a degree.
      const turn = 60 + i / 10 + (i % 2) / 2;
      const now = wallsInTheWay(plan, eyeFrom(turn), were);
      if (now.has(BOTTOM) !== were.has(BOTTOM)) changes.push(turn);
      were = now;
    }
    expect(changes).toHaveLength(1);
  });

  test("with or without what was before, differ only within the margin", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 359 }), fc.integer({ min: 6, max: 89 }), (turn, tilt) => {
        const eye = eyeFrom(turn, tilt);
        const [fresh, kept] = [wallsInTheWay(plan, eye), wallsInTheWay(plan, eye, new Set(plan.walls.keys()))];
        for (const id of fresh) expect(kept.has(id)).toBe(true);
      }),
    );
  });
});

describe("how much is left", () => {
  const gone = (faded: readonly string[]) => (wall: string) => (faded.includes(wall) ? 0 : 1);

  test("of a wall that fades: its lines, those of its openings, and its foot", () => {
    const [wall, opening, foot] = [partOf(scene, `wall ${BOTTOM}`), partOf(scene, "opening o"), partOf(scene, `foot ${BOTTOM}`)];
    expect(opacityOf(foot, gone([]), false)).toBeUndefined();
    expect(opacityOf(wall, gone([]), false)).toEqual({ faces: 1, lines: 1, glass: 0.34 });
    for (const part of [wall, opening]) {
      const left = opacityOf(part, gone([BOTTOM]), false);
      expect(left?.faces).toBeLessThan(0.1);
      expect(left?.lines).toBeGreaterThan(0.5);
      expect(left?.glass).toBeGreaterThan(0.1);
    }
    expect(opacityOf(foot, gone([BOTTOM]), false)).toMatchObject({ faces: 1 });
  });

  test("a joint stays as long as one of its walls does", () => {
    const joined = partsOf(scene, "joint");
    for (const joint of joined) {
      const [first = ""] = joint.walls ?? [];
      expect(opacityOf(joint, gone([first]), false)).toMatchObject({ faces: 1 });
      expect(opacityOf(joint, gone(joint.walls ?? []), false)?.faces).toBeLessThan(0.1);
    }
  });

  test("ceilings are only there inside", () => {
    for (const ceiling of partsOf(scene, "ceiling")) {
      expect(opacityOf(ceiling, gone([]), false)).toBeUndefined();
      expect(opacityOf(ceiling, gone([]), true)).toMatchObject({ faces: 1 });
    }
  });
});

describe("the floor under the pointer", () => {
  const camera = cameraOutside(fitOutside(scene.box, size), size);
  const split = withLevels(withStep(rectangle, "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 600]);

  test("is found where there is a room, also behind a wall", () => {
    const found = floorAt(plan, camera, toScreen(camera, [7_000, 0, 7_700]));
    expect(found?.x).toBeCloseTo(7_000, 0);
    expect(found?.y).toBeCloseTo(7_700, 0);
    expect(floorAt(plan, camera, toScreen(camera, [15_000, 0, 4_000]))).toBeUndefined();
    expect(floorAt(plan, camera, { x: 640, y: -9_000 })).toBeUndefined();
  });

  test("is the higher one of two levels", () => {
    expect(floorAt(split, camera, toScreen(camera, [8_000, 600, 4_000]))?.x).toBeCloseTo(8_000, 0);
    expect(floorAt(split, camera, toScreen(camera, [2_000, 0, 4_000]))?.x).toBeCloseTo(2_000, 0);
  });
});

describe("what a click selects", () => {
  const CEILING = 2_500;

  function look(given: Plan, turn: number, tilt: number, fades = true) {
    const shown = sceneOfPlan(homeOf(given));
    const camera = cameraOutside({ ...fitOutside(shown.box, size), turn, tilt }, size);
    const sight: Sight = { scene: shown, plan: given, ceiling: CEILING, camera, faded: fades ? wallsInTheWay(given, camera.eye) : new Set(), hasCeiling: false };
    const at = (place: Place) => toScreen(camera, place);
    return { sight, camera, at, thing: (place: Place) => thingAt(sight, at(place)), isSeen: (place: Place) => isSeen(sight, at(place)) };
  }

  const sofa = { kind: "sofa" } as const;

  test("walls, openings and pieces, and nothing beside them", () => {
    const { thing } = look(withPiece(withOpening(rectangle, "o", TOP, 3_000), "s", 6_000, 4_000, sofa), 0, 45);
    expect(thing([1_000, 1_000, 0])).toEqual({ kind: "wall", id: TOP });
    expect(thing([2_700, 1_500, 0])).toEqual({ kind: "opening", id: "o" });
    expect(thing([6_000, 300, 4_000])).toEqual({ kind: "piece", id: "s" });
    // The floor, and the ground.
    expect(thing([2_000, 0, 5_000])).toBeUndefined();
    expect(thing([-3_000, 0, 5_000])).toBeUndefined();
  });

  test("the nearest one first", () => {
    const two = withPiece(withPiece(rectangle, "near", 5_000, 5_000), "far", 5_000, 3_000);
    expect(look(two, 0, 10).thing([5_000, 1_000, 3_300])).toEqual({ kind: "piece", id: "near" });
    expect(look(two, 180, 10).thing([5_000, 1_000, 4_700])).toEqual({ kind: "piece", id: "far" });
  });

  test("a faded wall lets the pointer through, but its foot and its openings don't", () => {
    const given = withPiece(withOpening(rectangle, "o", BOTTOM, 7_000), "s", 7_000, 6_500, sofa);
    const [faded, whole] = [look(given, 0, 20), look(given, 0, 20, false)];
    expect(faded.sight.faded).toContain(BOTTOM);
    expect(faded.thing([7_000, 300, 6_500])).toEqual({ kind: "piece", id: "s" });
    expect(whole.thing([7_000, 300, 6_500])).toEqual({ kind: "wall", id: BOTTOM });
    expect(faded.thing([1_000, 1_500, 8_300])).toBeUndefined();
    expect(faded.thing([1_000, 20, 8_300])).toEqual({ kind: "wall", id: BOTTOM });
    expect(faded.thing([2_700, 1_500, 8_150])).toEqual({ kind: "opening", id: "o" });
  });

  test("a hole is its opening, unless there is furniture behind it", () => {
    const given = withPiece(withPiece(withOpening(withOpening(partitioned(), "door", "p", 2_000, "plain"), "window", TOP, 7_000), "s", 5_500, 2_000, sofa), "out", 7_000, 1_000, { kind: "chair" });
    const through = look(given, 90, 12, false);
    expect(through.thing([4_000, 1_900, 2_000])).toEqual({ kind: "opening", id: "door" });
    const inside: Plan = { ...given, walls: new Map([...given.walls].filter(([id]) => id !== LEFT)) };
    expect(look(inside, 90, 12, false).thing([5_200, 300, 2_000])).toEqual({ kind: "piece", id: "s" });
    // A window is closed.
    expect(look(given, 180, 12, false).thing([7_000, 1_500, 0])).toEqual({ kind: "opening", id: "window" });
  });

  test("names of rooms are hidden by pieces and walls, not by faded ones", () => {
    const given = withPiece(rectangle, "w", 5_000, 5_000);
    const faded = look(given, 0, 25);
    expect(faded.isSeen([5_000, 0, 3_500])).toBe(false);
    expect(faded.isSeen([2_000, 0, 6_000])).toBe(true);
    expect(look(given, 0, 25, false).isSeen([2_000, 0, 7_000])).toBe(false);
  });

  test("is the same as without the boxes around parts", async () => {
    const stepped = withLevels(withStep(withPiece(withOpening(partitioned(), "o", TOP, 7_000), "s", 2_000, 3_000, sofa), "t", [[7_000, 0], [7_000, 8_000]], TOP, BOTTOM), [8_500, 4_000, 300]);
    const isThere = (part: Part, faded: ReadonlySet<string>) => {
      const gone = part.walls !== undefined && part.walls.length > 0 && part.walls.every((id) => faded.has(id));
      return part.is === "foot" ? gone : part.is !== "ground" && part.is !== "ceiling" && !gone;
    };
    const parts = sceneOfPlan(homeOf(stepped)).parts.map((part) => ({ part, triangles: trianglesOf(part).concat(trianglesOf(part, "glass")) }));
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 359 }), fc.integer({ min: 8, max: 85 }), fc.integer({ min: 100, max: 1_180 }), fc.integer({ min: 100, max: 700 }), (turn, tilt, x, y) => {
        const { sight, camera } = look({ ...stepped, openings: new Map() }, turn, tilt);
        const along = rayAt(camera, { x, y });
        let [near, selects]: [number, Part["selects"]] = [Infinity, undefined];
        for (const { part, triangles } of sceneOfPlan(homeOf(sight.plan)).parts.map((each) => ({ part: each, triangles: parts.find(({ part: { key } }) => key === each.key && each.is !== "wall")?.triangles ?? trianglesOf(each) }))) {
          if (!isThere(part, sight.faded)) continue;
          const [far = Infinity] = hits(triangles, camera.eye, along).filter((k) => k > 0);
          if (far < near - 1e-3) [near, selects] = [far, part.selects];
        }
        expect(thingAt(sight, { x, y })).toEqual(selects);
      }),
      { numRuns: 60 },
    );
  });
});
