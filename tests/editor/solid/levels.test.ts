// Floors at the heights of their levels, and what is beside them. See "Scene" in data-model.md of the 3D view.
import { describe, expect, test } from "vitest";
import { type Opening, type Plan, homeOf } from "../../../src/core";
import { COLOURS, partsOfColour } from "../../../src/editor/solid/colours";
import type { Part, Scene } from "../../../src/editor/solid/scene";
import { BOTTOM, LEFT, RIGHT, TOP, rectangle, withLevels, withOpening, withPiece, withStep } from "../../core/build";
import { areaOf, hits, linesOf, looking, partOf, partsOf, placesIn, sceneOfPlan, trianglesOf } from "./reading";

const CEILING = 2_500;
const sceneFor = (plan: Plan) => sceneOfPlan(homeOf(plan));
/** The left part is 4 m wide, and the right one 6 m. */
const split = withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM);
const lowered = withLevels(split, [7_000, 4_000, -400]);
const raised = withLevels(split, [7_000, 4_000, 300]);

/** How high the floor is under a place, from each part that is there. */
const floorAt = (scene: Scene, x: number, y: number) =>
  partsOf(scene, "floor").flatMap((part) => hits(trianglesOf(part).filter((triangle) => looking(triangle)[1] > 1), [x + 0.3, 5_000, y + 0.1], [0, -1, 0]).map((far) => Math.round(5_000 - far)));
const upwards = ({ box }: Part) => [box.from[1], box.to[1]];
/** The brightest red of a part at a corner. Faces that meet there get different light. */
const redAt = (part: Part, x: number, up: number) =>
  Math.max(...placesIn(part.faces, part.origin).flatMap((place, i) => (Math.abs(place[0] - x) < 1 && Math.abs(place[1] - up) < 1 ? [part.faces.colours[i * 3] ?? 0] : [])));

describe("floors", () => {
  test("of a home without levels are flat, with nothing but that", () => {
    const scene = sceneFor(rectangle);
    const [floor, ...others] = partsOf(scene, "floor");
    expect(others).toEqual([]);
    if (!floor) throw new Error("There is no floor.");
    expect(upwards(floor)).toEqual([0, 0]);
    expect(linesOf(floor)).toEqual([]);
    expect(trianglesOf(floor).reduce((sum, triangle) => sum + areaOf(triangle), 0)).toBeCloseTo(80e6, -2);
    for (const is of ["step", "under", "sill"] as const) expect(partsOf(scene, is)).toEqual([]);
  });

  test("are as high as their levels", () => {
    expect([floorAt(sceneFor(raised), 2_000, 4_000), floorAt(sceneFor(raised), 7_000, 4_000)]).toEqual([[0], [300]]);
    expect([floorAt(sceneFor(lowered), 2_000, 4_000), floorAt(sceneFor(lowered), 7_000, 4_000)]).toEqual([[0], [-400]]);
  });

  test("have a hole where another level is in the middle", () => {
    const island = withLevels(withStep(rectangle, "t", [[3_000, 3_000], [5_000, 3_000], [5_000, 5_000], [3_000, 5_000]]), [4_000, 4_000, 300]);
    const scene = sceneFor(island);
    expect([floorAt(scene, 4_000, 4_000), floorAt(scene, 1_000, 4_000), floorAt(scene, 4_000, 1_000)]).toEqual([[300], [0], [0]]);
    expect(trianglesOf(partOf(scene, "step t")).reduce((sum, triangle) => sum + areaOf(triangle), 0)).toBeCloseTo(8_000 * 300, -2);
  });

  test("show their sides down to the lowest one, also along walls", () => {
    const sides = partsOf(sceneFor(lowered), "floor").map(upwards);
    expect(sides).toEqual(expect.arrayContaining([[-400, 0], [-400, -400]]));
  });
});

describe("the side of a step", () => {
  test("is between both heights, in the colour of sides, and has edges", () => {
    for (const [plan, heights] of [[raised, [0, 300]], [lowered, [-400, 0]]] as const) {
      const part = partOf(sceneFor(plan), "step t");
      expect(upwards(part)).toEqual(heights);
      expect([part.box.from[0], part.box.to[0], part.box.from[2], part.box.to[2]]).toEqual([4_000, 4_000, 0, 8_000]);
      expect(linesOf(part).length).toBeGreaterThanOrEqual(4);
    }
  });

  test("isn't there where the heights are the same", () => expect(trianglesOf(partOf(sceneFor(split), "step t"))).toEqual([]));
});

describe("walls", () => {
  test("go down to the lowest level beside them, and the ground is under the others", () => {
    const scene = sceneFor(lowered);
    const white = partsOfColour(COLOURS.wall)[0];
    const grey = partsOfColour(COLOURS.slab)[0];
    for (const id of [TOP, RIGHT, BOTTOM, LEFT]) expect(upwards(partOf(scene, `under ${id}`))).toEqual([-400, 0]);
    // The right wall is beside the sunken part, and the left one isn't.
    expect(redAt(partOf(scene, `under ${RIGHT}`), 10_000, -400)).toBeGreaterThan(white * 0.86);
    expect(redAt(partOf(scene, `under ${LEFT}`), 0, -400)).toBeLessThanOrEqual(Math.fround(grey) + 1e-6);
    expect(Math.min(...linesOf(partOf(scene, `wall ${RIGHT}`)).flat().map(([, up]) => up))).toBe(-400);
    expect(Math.min(...linesOf(partOf(scene, `wall ${LEFT}`)).flat().map(([, up]) => up))).toBe(0);
  });

  test("go up to the highest ceiling beside them", () => {
    const scene = sceneFor(withLevels(split, [7_000, 4_000, 0, 3_200]));
    expect([TOP, RIGHT, BOTTOM, LEFT].map((id) => upwards(partOf(scene, `wall ${id}`))[1])).toEqual([3_200, 3_200, 3_200, CEILING]);
    expect(scene.box.to[1]).toBe(3_200);
    const ceilings = partsOf(scene, "ceiling").map(upwards);
    expect(ceilings).toEqual(expect.arrayContaining([[CEILING, CEILING], [3_200, 3_200], [CEILING, 3_200]]));
  });

  test("have a hole below the main height for a door of a sunken part, and a sill under one that stays above it", () => {
    const plan = withOpening(lowered, "d", RIGHT, 4_000, "door");
    const withBottom = (bottom: number): Plan => ({ ...plan, openings: new Map(plan.openings).set("d", { ...plan.openings.get("d"), bottom } as Opening) });
    const through = (scene: Scene, key: string, up: number) => hits(trianglesOf(partOf(scene, key)), [11_000, up, 4_000.3], [-1, 0, 0]).length;
    const low = sceneFor(withBottom(-400));
    expect([through(low, `under ${RIGHT}`, -200), through(low, `wall ${RIGHT}`, 1_000), through(low, `wall ${RIGHT}`, 1_750)]).toEqual([0, 0, 2]);
    expect(partOf(low, "opening d").box.from[1]).toBe(-390);
    expect(partsOf(low, "sill")).toEqual([]);
    const high = sceneFor(withBottom(300));
    expect([through(high, `under ${RIGHT}`, -200), through(high, `wall ${RIGHT}`, 200)]).toEqual([2, 0]);
    expect(upwards(partOf(high, "sill d"))).toEqual([0, 300]);
  });
});

test("furniture stands on the level under it", () => {
  const plan = withPiece(withPiece(raised, "a", 2_000, 4_000), "b", 7_000, 4_000);
  expect(["a", "b"].map((id) => partOf(sceneFor(plan), `piece ${id}`).box.from[1])).toEqual([0, 300]);
});
