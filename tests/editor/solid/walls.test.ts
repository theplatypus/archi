// Walls with their holes, doors and windows. See "Walls and openings" in contracts/shapes.md of the 3D view.
import { describe, expect, test } from "vitest";
import { type Door, type Opening, type Plan, type Window, computed, homeOf } from "../../../src/core";
import { COLOURS, partsOfColour } from "../../../src/editor/solid/colours";
import type { Part, Scene } from "../../../src/editor/solid/scene";
import { BOTTOM, LEFT, TOP, partitioned, rectangle, withOpening, withWall } from "../../core/build";
import { hits, linesOf, partOf, partsOf, placesIn, sceneOfPlan, trianglesOf } from "./reading";

const CEILING = 2_500;
const sceneFor = (plan: Plan, more = {}) => sceneOfPlan(homeOf(plan), more);
/** The top wall is from y = -300 to 0. How often a line from behind it to the inside meets its faces at this place. */
const through = (scene: Scene, x: number, up: number, key = `wall ${TOP}`) => hits(trianglesOf(partOf(scene, key)), [x, up, -1_000], [0, 0, 1]).length;
const given = <T extends Opening>(plan: Plan, id: string, more: Partial<T>): Plan => ({ ...plan, openings: new Map(plan.openings).set(id, { ...plan.openings.get(id), ...more } as Opening) });
/** The size along, upwards and across of the parts of a shape that are joined, by their colour. */
function coloured(part: Part, colour: Parameters<typeof partsOfColour>[0], of: "faces" | "glass" = "faces") {
  const [red, green, blue] = partsOfColour(colour);
  const { colours } = part[of];
  const places = placesIn(part[of], part.origin).filter((_, i) => {
    const [r = 0, g = 0, b = 0] = colours.slice(i * 3, i * 3 + 3);
    // The light makes all three darker by as much.
    const light = r / red;
    return light > 0.7 && light <= 1.001 && Math.abs(g / green - light) < 0.004 && Math.abs(b / blue - light) < 0.004;
  });
  const range = (k: 0 | 1 | 2) => [Math.min(...places.map((place) => place[k])), Math.max(...places.map((place) => place[k]))].map(Math.round);
  return { count: places.length / 36, x: range(0), up: range(1), y: range(2) };
}

describe("a wall", () => {
  test("has the outline of the plan, up to the ceiling", () => {
    const scene = sceneFor(rectangle);
    for (const { wall, points } of computed(rectangle).walls.values()) {
      const part = partOf(scene, `wall ${wall}`);
      expect(part.selects).toEqual({ kind: "wall", id: wall });
      for (const p of points) for (const up of [0, CEILING]) expect(placesIn(part.faces, part.origin).some((place) => Math.hypot(place[0] - p.x, place[1] - up, place[2] - p.y) < 0.1)).toBe(true);
      expect([part.box.from[1], part.box.to[1]]).toEqual([0, CEILING]);
    }
  });

  test("has a hole for an opening on the floor, above it, and none above the wall", () => {
    const plan = withOpening(withOpening(withOpening(rectangle, "door", TOP, 2_000, "door"), "window", TOP, 5_000), "plain", TOP, 8_000, "plain");
    const scene = sceneFor(plan);
    // Under, in and over each, 1 mm from its edges.
    expect([1, 2_099, 2_101].map((up) => through(scene, 2_000.3, up))).toEqual([0, 0, 2]);
    expect([899, 901, 2_099, 2_101].map((up) => through(scene, 5_000.3, up))).toEqual([2, 0, 0, 2]);
    expect([1, 2_099, 2_101].map((up) => through(scene, 8_000.3, up))).toEqual([0, 0, 2]);
    expect([1_549, 1_551, 2_449, 2_451].map((x) => through(scene, x, 1_001))).toEqual([2, 0, 0, 2]);
    expect([3_000.3, 6_500.3].map((x) => through(scene, x, 1_001))).toEqual([2, 2]);
  });

  test("is cut up to its top by an opening that reaches it, and isn't by one that is over it", () => {
    const plan = withOpening(withOpening(rectangle, "o1", TOP, 2_000), "o2", TOP, 6_000);
    const scene = sceneFor(given(given(plan, "o1", { bottom: 2_000, height: 1_200 }), "o2", { bottom: 2_600 }));
    expect([1_999, 2_001, 2_499].map((up) => through(scene, 2_000.3, up))).toEqual([2, 0, 0]);
    expect([100, 2_499].map((up) => through(scene, 6_000.3, up))).toEqual([2, 2]);
    expect(partOf(scene, "opening o1").box.to[1]).toBe(CEILING);
    expect(trianglesOf(partOf(scene, "opening o2"))).toEqual([]);
  });

  test("that stands free has both of its ends, also at an angle", () => {
    const plan = withWall(rectangle, "free", [3_000, 3_000], [6_000, 5_000], { kind: "partition", thickness: 70 });
    const { box, lines } = partOf(sceneFor(plan), "wall free");
    const xs = computed(plan).walls.get("free")?.points.map(({ x }) => x) ?? [];
    expect([box.from[0], box.to[0]]).toEqual([expect.closeTo(Math.min(...xs), 1), expect.closeTo(Math.max(...xs), 1)]);
    expect(lines.places.length).toBeGreaterThan(0);
  });

  test("leaves a dark foot where it isn't cut to the floor", () => {
    const scene = sceneFor(withOpening(withOpening(rectangle, "door", TOP, 2_000, "door"), "window", TOP, 5_000));
    expect([2_000.3, 5_000.3, 8_000.3].map((x) => through(scene, x, 20, `foot ${TOP}`))).toEqual([0, 2, 2]);
    expect(partOf(scene, `foot ${TOP}`).walls).toEqual([TOP]);
  });

  test("has no lines across another wall that it meets, and one at each free end", () => {
    const plan = withWall(rectangle, "p", [4_000, 0, TOP], [4_000, 3_000], { kind: "partition", thickness: 70 });
    const scene = sceneFor(plan);
    const levelLines = (id: string) => linesOf(partOf(scene, `wall ${id}`)).filter(([a, b]) => a[1] === CEILING && b[1] === CEILING);
    expect(levelLines("p")).toHaveLength(3);
    for (const place of levelLines("p").flat()) expect(place[2]).toBeGreaterThanOrEqual(0);
    // The line of the wall that it meets stops on both sides of it.
    expect(levelLines(TOP).some(([a, b]) => a[2] === 0 && b[2] === 0 && Math.min(a[0], b[0]) < 4_000 && Math.max(a[0], b[0]) > 4_000)).toBe(false);
  });

  test("is orange-red when it is selected, and its top too", () => {
    const part = partOf(sceneFor(rectangle, { walls: [TOP] }), `wall ${TOP}`);
    expect(coloured(part, COLOURS.chosen.ink).count).toBeGreaterThan(0);
    expect(coloured(part, COLOURS.cut).count).toBe(0);
    expect(coloured(partOf(sceneFor(rectangle), `wall ${TOP}`), COLOURS.cut).up).toEqual([CEILING, CEILING]);
  });
});

describe("a joint", () => {
  test("fills the corner between three walls, and fades with all of them", () => {
    const plan = withWall(rectangle, "p", "c1", [4_000, 4_000], { kind: "partition", thickness: 70 });
    const [joint, ...others] = partsOf(sceneFor(plan), "joint");
    expect(others).toEqual([]);
    expect(joint?.walls?.toSorted()).toEqual(["p", TOP, LEFT]);
    expect([joint?.box.from[1], joint?.box.to[1]]).toEqual([0, CEILING]);
  });

  test("isn't needed between two walls, nor where a partition ends on a wall", () => expect(partsOf(sceneFor(partitioned()), "joint")).toEqual([]));
});

describe("a door", () => {
  const door = (more: Partial<Door>) => partOf(sceneFor(given<Door>(withOpening(rectangle, "d", TOP, 2_000, "door"), "d", more)), "opening d");

  test.each([
    // The top wall goes from left to right, so its right side is inside, and its start on the left.
    ["start", "right", [1_550, 1_590], [0, 900]],
    ["end", "right", [2_410, 2_450], [0, 900]],
    ["start", "left", [1_550, 1_590], [-1_200, -300]],
    ["end", "left", [2_410, 2_450], [-1_200, -300]],
  ] as const)("with its hinges at the %s opens to the %s", (hinges, opensTo, x, y) => {
    expect(coloured(door({ hinges, opensTo }), COLOURS.leaf)).toMatchObject({ x, y, up: [10, 2_100] });
  });

  test("with two leaves has one at each end, half as wide", () => {
    const part = door({ type: "double", width: 1_400 });
    expect(coloured(part, COLOURS.leaf)).toMatchObject({ count: 2, x: [1_300, 2_700], y: [0, 700] });
    expect(coloured(part, COLOURS.handle).count).toBe(2);
  });

  test.each([["start", [920, 1_820]], ["end", [2_180, 3_080]]] as const)("that slides to the %s is beside its hole", (hinges, x) => {
    expect(coloured(door({ type: "sliding", hinges }), COLOURS.leaf)).toMatchObject({ x, y: [10, 50] });
  });

  test("has a handle on the side of its hole", () => {
    expect(coloured(door({}), COLOURS.handle)).toMatchObject({ x: [1_590, 1_620], y: [780, 880], up: [1_000, 1_020] });
  });
});

describe("a window", () => {
  const window = (more: Partial<Window>) => partOf(sceneFor(given<Window>(withOpening(rectangle, "w", TOP, 5_000), "w", more)), "opening w");
  const handle = (more: Partial<Window>) => coloured(window(more), COLOURS.handle);

  test("is closed, with a frame and glass in the middle of its wall", () => {
    const part = window({ type: "single" });
    expect(coloured(part, COLOURS.frame)).toMatchObject({ count: 4, x: [4_400, 5_600], y: [-175, -125], up: [900, 2_100] });
    expect(coloured(part, COLOURS.glass, "glass")).toMatchObject({ count: 1, x: [4_450, 5_550], up: [950, 2_050] });
  });

  test("shows by its handle how it opens", () => {
    expect(handle({ type: "single", hinges: "start" })).toMatchObject({ count: 1, x: [5_560, 5_580], up: [1_430, 1_550], y: [-125, -100] });
    expect(handle({ type: "single", hinges: "end" })).toMatchObject({ x: [4_420, 4_440] });
    expect(handle({ type: "single", opensTo: "left" })).toMatchObject({ y: [-200, -175] });
    expect(handle({ type: "double" })).toMatchObject({ x: [5_020, 5_040] });
    expect(handle({ type: "tilting" })).toMatchObject({ x: [4_940, 5_060], up: [2_060, 2_080] });
    expect(handle({ type: "fixed" }).count).toBe(0);
  });

  test("has two frames with two leaves, and one behind the other when it slides", () => {
    expect(coloured(window({ type: "double" }), COLOURS.frame)).toMatchObject({ count: 8, y: [-175, -125] });
    const slides = window({ type: "sliding" });
    expect(coloured(slides, COLOURS.frame)).toMatchObject({ count: 8, y: [-210, -90] });
    const glass = trianglesOf(slides, "glass").map((triangle) => triangle.map(([x, , y]) => ({ x, y })));
    /** How far the pane that slides is inside: the one on the right when it slides to the start. */
    const inside = (isRight: boolean) => Math.max(...glass.filter((triangle) => triangle.some(({ x }) => (isRight ? x > 5_100 : x < 4_900))).flatMap((triangle) => triangle.map(({ y }) => y)));
    expect(inside(true)).toBeGreaterThan(inside(false));
  });

  test("fits into the thinnest wall, and into the smallest hole", () => {
    const plan = given<Window>(withOpening(withWall(rectangle, "thin", [3_000, 3_000], [6_000, 3_000], { kind: "partition", thickness: 10 }), "w", "thin", 1_000), "w", { type: "sliding", width: 300, height: 300 });
    const { box } = partOf(sceneFor(plan), "opening w");
    expect(box.to[1] - box.from[1]).toBeCloseTo(300, 1);
    expect(coloured(partOf(sceneFor(plan), "opening w"), COLOURS.frame).y).toEqual([2_995, 3_005]);
  });

  test("is amber when a piece covers it, and orange-red when it is selected", () => {
    const plan = withOpening(rectangle, "w", TOP, 5_000);
    const tall = { ...plan, openings: new Map(plan.openings).set("w", { ...plan.openings.get("w"), height: 2_000 } as Window) };
    expect(coloured(partOf(sceneFor(tall), "opening w"), COLOURS.marked.fill).count).toBe(8);
    expect(coloured(partOf(sceneFor(tall, { opening: "w" }), "opening w"), COLOURS.chosen.fill).count).toBe(8);
  });
});

test("a plain opening is only a hole, until it is selected", () => {
  const plan = withOpening(rectangle, "o", BOTTOM, 5_000, "plain");
  const part = partOf(sceneFor(plan), "opening o");
  expect([trianglesOf(part), linesOf(part)]).toEqual([[], []]);
  expect(linesOf(partOf(sceneFor(plan, { opening: "o" }), "opening o"))).toHaveLength(8);
});
