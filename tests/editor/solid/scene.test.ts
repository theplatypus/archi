// The parts of a scene, and which of them stay the same objects. See "Scene" in data-model.md of the 3D view.
import { describe, expect, test } from "vitest";
import { type Home, type Opening, type Plan, type Wall, homeOf } from "../../../src/core";
import { sceneOf } from "../../../src/editor/solid/scene";
import { BOTTOM, LEFT, RIGHT, TOP, homeWith, partitioned, rectangle, withLevels, withOpening, withPiece, withStep, withWall } from "../../core/build";
import { changedIn, partOf, partsOf, sceneOfPlan, shownOf } from "./reading";

const plan = withPiece(withPiece(withOpening(withOpening(partitioned(), "d", "p", 4_000, "door"), "w", TOP, 7_000), "a", 2_000, 4_000), "b", 7_000, 4_000);
const withPlan = (given: Plan): Home => homeOf(given);
const before = sceneOfPlan(withPlan(plan));
/** What is new after this plan is shown instead. */
const after = (given: Plan, more = {}) => changedIn(before, sceneOf(shownOf(withPlan(given), "s1", more), before));
const setWall = (given: Plan, id: string, more: Partial<Wall>): Plan => ({ ...given, walls: new Map(given.walls).set(id, { ...given.walls.get(id), ...more } as Wall) });
const setOpening = (given: Plan, id: string, more: Partial<Opening>): Plan => ({ ...given, openings: new Map(given.openings).set(id, { ...given.openings.get(id), ...more } as Opening) });

test("a scene has every wall, opening, piece and room, a slab and the ground, each with its own key", () => {
  expect(before.parts.map(({ key }) => key).toSorted()).toEqual(
    [
      ...[TOP, RIGHT, BOTTOM, LEFT, "p"].flatMap((id) => [`wall ${id}`, `foot ${id}`]),
      "opening d",
      "opening w",
      "piece a",
      "piece b",
      ...partsOf(before, "floor").map(({ key }) => key),
      ...partsOf(before, "ceiling").map(({ key }) => key),
      "slab",
      "ground",
    ].toSorted(),
  );
  expect([partsOf(before, "floor").length, partsOf(before, "ceiling").length]).toEqual([2, 2]);
  expect(before.box).toEqual({ from: [-300, 0, -300], to: [10_300, 2_500, 8_300] });
  expect(partOf(before, "ground").origin).toEqual([5_000, before.ground, 4_000]);
});

describe("only what changes is new", () => {
  test("nothing, for the same plan", () => expect(after(plan)).toEqual([]));

  test("a piece that moves", () => expect(after(withPiece(plan, "a", 2_500, 4_000))).toEqual(["piece a"]));

  test("an opening that moves, with its wall", () => expect(after(setOpening(plan, "w", { at: 6_500 }))).toEqual([`foot ${TOP}`, "opening w", `wall ${TOP}`]));

  test("what is selected", () => {
    expect(after(plan, { walls: ["p"] })).toEqual(["foot p", "wall p"]);
    expect(after(plan, { opening: "w" })).toEqual(["opening w"]);
    expect(after(plan, { piece: "b" })).toEqual(["piece b"]);
  });

  test("a thicker wall, with its neighbours and the rooms beside it", () => {
    const changed = after(setWall(plan, "p", { thickness: 200 }));
    expect(changed).toEqual(expect.arrayContaining(["wall p", "foot p", "opening d"]));
    expect(changed.filter((key) => /^(piece|wall|opening)/.test(key))).toEqual(["opening d", "wall p", `wall ${TOP}`, `wall ${BOTTOM}`]);
  });

  test("the height of a level, with what stands on it", () => {
    const stepped = withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM);
    const two = withPiece(withPiece(withLevels(stepped, [7_000, 4_000, 300]), "a", 2_000, 4_000), "b", 7_000, 4_000);
    const first = sceneOfPlan(withPlan(two));
    const changed = changedIn(first, sceneOf(shownOf(withPlan(withLevels(two, [7_000, 4_000, 400]))), first));
    expect(changed.filter((key) => !key.startsWith("floor"))).toEqual(["piece b", "step t"]);
    expect(changed.filter((key) => key.startsWith("floor"))).toHaveLength(1);
  });

  test("the ceiling, with the walls but no furniture", () => {
    const changed = after(plan, { ceiling: 2_700 });
    expect(changed.filter((key) => key.startsWith("wall"))).toHaveLength(5);
    expect(changed.filter((key) => /^(piece|floor|slab|ground)/.test(key))).toEqual([]);
  });
});

describe("floors", () => {
  const home = homeWith([rectangle, plan, partitioned()]);

  test("below are one plain part each, and those above aren't there", () => {
    const scene = sceneOf(shownOf(home, "s2"));
    expect(partsOf(scene, "below").map(({ key }) => key)).toEqual(["below s1"]);
    const { ceiling, thickness } = home.floors[0] ?? { ceiling: 0, thickness: 0 };
    expect(partOf(scene, "below s1").box.from[1]).toBe(-ceiling - thickness);
    expect(partOf(scene, "below s1").box.to[1]).toBeLessThan(0);
    expect(scene.ground).toBe(-ceiling - thickness - 80);
    expect(partsOf(sceneOf(shownOf(home, "s3")), "below")).toHaveLength(2);
    expect(partsOf(sceneOf(shownOf(home, "s1")), "below")).toEqual([]);
  });

  test("under the ground are only there from a basement", () => {
    const withBasement = { ...home, ground: "s2" };
    expect(partsOf(sceneOf(shownOf(withBasement, "s2")), "below")).toEqual([]);
    expect(partsOf(sceneOf(shownOf(withBasement, "s3")), "below").map(({ key }) => key)).toEqual(["below s2"]);
  });

  test("below stay when the shown one changes", () => {
    const first = sceneOf(shownOf(home, "s2"));
    const next: Home = { ...home, floors: home.floors.map((floor) => (floor.id === "s2" ? { ...floor, plan: withPiece(plan, "a", 2_500, 4_000) } : floor)) };
    expect(changedIn(first, sceneOf(shownOf(next, "s2"), first))).toEqual(["piece a"]);
  });

  test("below stay while anything of the shown one is edited, and its ceiling moves what lies over it", () => {
    const first = sceneOf(shownOf(home, "s3"));
    const edits: Partial<Home["floors"][number]>[] = [{ plan: withOpening(partitioned(), "o", TOP, 2_000) }, { ceiling: 2_800 }, { name: "Attic" }, { thickness: 500 }];
    for (const edit of edits) {
      const next: Home = { ...home, floors: home.floors.map((floor) => (floor.id === "s3" ? { ...floor, ...edit } : floor)) };
      expect(changedIn(first, sceneOf(shownOf(next, "s3"), first)).filter((key) => key.startsWith("below"))).toEqual([]);
    }
    const higher: Home = { ...home, floors: home.floors.map((floor) => (floor.id === "s1" ? { ...floor, ceiling: 3_000 } : floor)) };
    const then = sceneOf(shownOf(higher, "s3"), first);
    expect(changedIn(first, then).filter((key) => key.startsWith("below"))).toEqual(["below s1"]);
    expect(then.box.from[1]).toBe(first.box.from[1] - 500);
  });

  test("below make room for a sunken part", () => {
    const sunken = withLevels(withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM), [7_000, 4_000, -600]);
    const scene = sceneOf(shownOf(homeWith([rectangle, sunken]), "s2"));
    expect(partOf(scene, "below s1").box.to[1]).toBeLessThan(-600);
  });
});

test("walls that stand inside a room have no slab of their own", () => {
  const alone = withWall(rectangle, "free", [3_000, 3_000], [6_000, 3_000]);
  expect(partOf(sceneOfPlan(withPlan(alone)), "slab").faces.places.length).toBe(partOf(sceneOfPlan(withPlan(rectangle)), "slab").faces.places.length);
});

test("an empty floor has the ground, and a place to look at", () => {
  const scene = sceneOfPlan(withPlan({ ...rectangle, walls: new Map(), corners: new Map() }));
  expect(scene.parts.map(({ key }) => key)).toEqual(["slab", "ground"]);
  expect(scene.box).toEqual({ from: [0, 0, 0], to: [10_000, 2_500, 8_000] });
});
