import { describe, expect, test } from "vitest";
import { type Floor, type Home, floorName, floorsChanged, freeFloorId, homeArea, homeOf, liesAt, nearestFloor, rankOf, sameHome, withPlan } from "../../src/core/home/home";
import { startingPlan } from "../../src/core/plan/model";
import { partitioned, rectangle } from "./build";

const floor = (id: string, more: Partial<Floor> = {}): Floor => ({ id, ceiling: 2_500, thickness: 200, plan: rectangle, ...more });
/** Two basements, the ground floor `s1` and two floors above it. */
const house: Home = { ground: "s1", floors: [floor("b2"), floor("b1", { ceiling: 2_100, thickness: 250 }), floor("s1"), floor("s2"), floor("s3", { name: "Attic" })] };

describe("places and names", () => {
  test("floors are counted from the ground floor", () => {
    expect(house.floors.map(({ id }) => rankOf(house, id))).toEqual([-2, -1, 0, 1, 2]);
  });

  test("a floor is called after its place, unless it has a name", () => {
    expect(house.floors.map(({ id }) => floorName(house, id))).toEqual(["Basement 2", "Basement", "Ground floor", "Floor 1", "Attic"]);
  });

  test("the next id is free, and one that isn't of this form doesn't count", () => {
    expect(freeFloorId(house)).toBe("s4");
    expect(freeFloorId({ ground: "attic", floors: [floor("attic")] })).toBe("s1");
  });

  test("an unknown floor is an error of the program", () => {
    expect(() => floorName(house, "s9")).toThrow("s9");
  });
});

describe("heights", () => {
  test("each floor lies on the ceilings and thicknesses below it", () => {
    const heights: Home = { ground: "s1", floors: [floor("s1"), floor("s2", { thickness: 200 }), floor("s3", { ceiling: 2_800 })] };
    expect(heights.floors.map(({ id }) => liesAt(heights, id))).toEqual([0, 2_700, 5_400]);
  });

  test("basements go down by their own height", () => {
    expect(liesAt(house, "b1")).toBe(-2_350);
    expect(liesAt(house, "b2")).toBe(-2_350 - 2_700);
    expect(Object.is(liesAt(house, "s1"), 0)).toBe(true);
  });

  test("the highest floor's own height moves nothing", () => {
    const higher = { ...house, floors: house.floors.map((one) => (one.id === "s3" ? { ...one, ceiling: 9_000 } : one)) };
    for (const { id } of house.floors) expect(liesAt(higher, id)).toBe(liesAt(house, id));
  });
});

test("the area of the home is that of all floors", () => {
  expect(homeArea(house)).toBeCloseTo(5 * 80e6);
});

describe("comparing", () => {
  test("a home with one floor and the starting room is the same each time", () => {
    expect(sameHome(homeOf(), homeOf(startingPlan("rectangle")))).toBe(true);
  });

  test("any difference counts", () => {
    const change = (more: Partial<Floor>): Home => ({ ...house, floors: house.floors.map((one) => (one.id === "s2" ? { ...one, ...more } : one)) });
    expect(sameHome(house, change({}))).toBe(true);
    for (const more of [{ name: "Kids" }, { ceiling: 2_600 }, { thickness: 0 }, { plan: partitioned() }]) expect(sameHome(house, change(more))).toBe(false);
    expect(sameHome(house, { ...house, ground: "s2" })).toBe(false);
    expect(sameHome(house, { ...house, floors: house.floors.slice(1) })).toBe(false);
  });

  test("another plan on one floor leaves every other one the same object", () => {
    const changed = withPlan(house, "s2", partitioned());
    for (const [i, one] of house.floors.entries()) expect(changed.floors[i] === one).toBe(one.id !== "s2");
    expect(withPlan(house, "s2", rectangle)).toBe(house);
  });
});

describe("the floors that a step is about", () => {
  const without = (...ids: string[]): Home => ({ ...house, floors: house.floors.filter(({ id }) => !ids.includes(id)) });

  test("new, gone and different ones, from the lowest", () => {
    expect(floorsChanged(house, house)).toEqual([]);
    expect(floorsChanged(withPlan(house, "s3", partitioned()), withPlan(house, "b1", partitioned()))).toEqual(["b1", "s3"]);
    expect(floorsChanged(without("s2"), house)).toEqual(["s2"]);
    expect(floorsChanged(house, withPlan(without("b1"), "s3", partitioned()))).toEqual(["s3", "b1"]);
  });

  test("when a floor is gone, the nearest one below takes its place, or else the nearest above", () => {
    expect(nearestFloor(house, house, "s2")).toBe("s2");
    expect(nearestFloor(house, without("s2"), "s2")).toBe("s1");
    expect(nearestFloor(house, without("s2", "s1"), "s2")).toBe("b1");
    expect(nearestFloor(house, without("b2", "b1"), "b1")).toBe("s1");
  });
});
