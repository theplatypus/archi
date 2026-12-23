// The commands of contracts/commands.md of doors-and-windows.
import { describe, expect, test } from "vitest";
import { Session, type Plan } from "../../src/core";
import { describe as describePlan } from "../../src/core/commands/describe-plan";
import { type CommandName, type InputOf, call, runCommand } from "../../src/core/commands/registry";
import { BOTTOM, LEFT, TOP, partitioned, rectangle, withLock, withOpening } from "./build";

const run = <Name extends CommandName>(plan: Plan, name: Name, input: InputOf<Name>) => runCommand(plan, call(name, input));
function after<Name extends CommandName>(plan: Plan, name: Name, input: InputOf<Name>): Plan {
  const ran = run(plan, name, input);
  if ("refusal" in ran) throw new Error(ran.refusal.message);
  return ran.plan;
}
const refusal = <Name extends CommandName>(plan: Plan, name: Name, input: InputOf<Name>) => {
  const ran = run(plan, name, input);
  return "refusal" in ran ? ran.refusal : undefined;
};
const one = (plan: Plan, id = "o1") => plan.openings.get(id);

describe("place-opening", () => {
  test("gives each kind its usual sizes", () => {
    const at = 3_000;
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "door" }))).toEqual({
      id: "o1", wall: TOP, at, kind: "door", width: 900, height: 2_100, type: "single", hinges: "start", opensTo: "right",
    });
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "window" }))).toEqual({
      id: "o1", wall: TOP, at, kind: "window", width: 1_200, height: 1_200, aboveFloor: 900,
    });
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "plain" }))).toEqual({ id: "o1", wall: TOP, at, kind: "plain", width: 900, height: 2_100 });
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "door", type: "double" }))).toMatchObject({ type: "double", width: 1_400 });
  });

  test("takes other sizes, a side, hinges and an id", () => {
    const input = { wall: LEFT, at: 4_000, kind: "door", width: 800, height: 2_000, type: "sliding", hinges: "end", opensTo: "left" } as const;
    const ran = run(rectangle, "place-opening", { ...input, newOpening: "front" });
    if ("refusal" in ran) throw new Error(ran.refusal.message);
    expect(ran.plan.openings.get("front")).toEqual({ id: "front", ...input });
    expect(ran.result).toEqual({ created: ["front"], removed: [] });
    expect(refusal(ran.plan, "place-opening", { wall: TOP, at: 3_000, kind: "door", newOpening: "front" })).toMatchObject({ code: "invalid-input" });
    expect(one(after(ran.plan, "place-opening", { wall: TOP, at: 3_000, kind: "window" }))).toBeDefined();
  });

  test("puts the hinges on the side of the nearest neighbour", () => {
    const hinges = (plan: Plan, at: number) => {
      const door = one(after(plan, "place-opening", { wall: TOP, at, kind: "door" }));
      return door?.kind === "door" ? door.hinges : undefined;
    };
    expect(hinges(rectangle, 9_000)).toBe("end");
    // The partition is nearer than the corner, then a window is.
    expect(hinges(partitioned(), 3_000)).toBe("end");
    expect(hinges(withOpening(rectangle, "a", TOP, 7_000), 5_500)).toBe("end");
  });

  test("works in a partition and in a locked wall, and leaves no lock", () => {
    expect(one(after(partitioned(), "place-opening", { wall: "p", at: 2_000, kind: "door" }))?.wall).toBe("p");
    const locked = withLock(rectangle, TOP);
    const next = after(locked, "place-opening", { wall: TOP, at: 2_000, kind: "window" });
    expect(next.walls).toBe(locked.walls);
  });

  test("is refused where there is no space, and pushes nothing", () => {
    const plan = withOpening(rectangle, "a", TOP, 3_000);
    expect(refusal(plan, "place-opening", { wall: TOP, at: 3_500, kind: "door" })).toMatchObject({ reason: "no-space-door", wall: TOP });
    expect(refusal(plan, "place-opening", { wall: TOP, at: 100, kind: "door" })).toMatchObject({ reason: "no-space-door" });
    expect(refusal(plan, "place-opening", { wall: "w9", at: 100, kind: "door" })).toMatchObject({ code: "unknown-element", id: "w9" });
  });

  test("refuses inputs that don't fit the kind or the limits", () => {
    const at = 3_000;
    for (const input of [
      { wall: TOP, at, kind: "door", aboveFloor: 100 },
      { wall: TOP, at, kind: "window", hinges: "end" },
      { wall: TOP, at, kind: "window", type: "double" },
      { wall: TOP, at, kind: "plain", opensTo: "left" },
      { wall: TOP, at, kind: "plain", aboveFloor: 100 },
      { wall: TOP, at, kind: "door", width: 299 },
      { wall: TOP, at, kind: "door", height: 10_001 },
      { wall: TOP, at, kind: "window", aboveFloor: -1 },
      { wall: TOP, at: -1, kind: "window" },
      { wall: TOP, at, kind: "window", locked: true },
    ]) {
      expect(runCommand(rectangle, { name: "place-opening", input })).toMatchObject({ refusal: { code: "invalid-input" } });
    }
  });
});

describe("move-opening", () => {
  const plan = withOpening(withOpening(rectangle, "d", TOP, 2_000, "door"), "a", TOP, 6_000);

  test("moves it to an exact place, on its wall or another one", () => {
    expect(after(plan, "move-opening", { opening: "d", at: 3_000 }).openings.get("d")).toMatchObject({ wall: TOP, at: 3_000, width: 900, opensTo: "right" });
    const moved = after(plan, "move-opening", { opening: "d", wall: LEFT, at: 3_000, opensTo: "left" });
    expect(moved.openings.get("d")).toMatchObject({ wall: LEFT, at: 3_000, hinges: "start", opensTo: "left" });
    expect(after(plan, "move-opening", { opening: "a", wall: LEFT, at: 3_000 }).openings.get("a")).toMatchObject({ wall: LEFT, aboveFloor: 900 });
  });

  test("is refused exactly where there is no space, and pushes nothing", () => {
    expect(refusal(plan, "move-opening", { opening: "d", at: 5_000 })).toMatchObject({ reason: "no-space-window", opening: "a" });
    expect(refusal(plan, "move-opening", { opening: "d", at: 400 })).toMatchObject({ reason: "no-space-door", opening: "d" });
  });

  test("refuses what doesn't exist or doesn't fit the kind", () => {
    expect(refusal(plan, "move-opening", { opening: "x", at: 3_000 })).toEqual({ code: "unknown-element", message: "The plan has no opening x.", id: "x" });
    expect(refusal(plan, "move-opening", { opening: "d", wall: "w9", at: 3_000 })).toMatchObject({ code: "unknown-element", id: "w9" });
    expect(refusal(plan, "move-opening", { opening: "a", at: 6_100, opensTo: "left" })).toMatchObject({ code: "invalid-input" });
  });
});

describe("set-opening", () => {
  const plan = withOpening(withOpening(rectangle, "d", TOP, 2_000, "door"), "a", TOP, 6_000);

  test.each([
    ["the middle", {}, 2_000],
    ["the edge towards the start", { keeps: "start" }, 2_050],
    ["the edge towards the end", { keeps: "end" }, 1_950],
  ] as const)("changes the width and keeps %s", (_name, keeps, at) => {
    expect(after(plan, "set-opening", { opening: "d", width: 1_000, ...keeps }).openings.get("d")).toMatchObject({ width: 1_000, at });
  });

  test("changes only what is named", () => {
    const next = after(plan, "set-opening", { opening: "a", height: 600, aboveFloor: 1_500 });
    expect(next.openings.get("a")).toEqual({ ...plan.openings.get("a"), height: 600, aboveFloor: 1_500 });
    expect(next.openings.get("d")).toBe(plan.openings.get("d"));
    expect(after(plan, "set-opening", { opening: "d", width: 1_000, height: undefined, hinges: undefined }).openings.get("d")).toEqual({ ...plan.openings.get("d"), width: 1_000 });
    expect(after(plan, "move-opening", { opening: "d", at: 2_100, opensTo: undefined }).openings.get("d")).toEqual({ ...plan.openings.get("d"), at: 2_100 });
    expect(after(plan, "set-opening", { opening: "d", hinges: "end", opensTo: "left" }).openings.get("d")).toEqual({ ...plan.openings.get("d"), hinges: "end", opensTo: "left" });
  });

  test("gives a door the usual width of its new type, and keeps a width that was changed", () => {
    const double = after(plan, "set-opening", { opening: "d", type: "double" });
    expect(double.openings.get("d")).toMatchObject({ type: "double", width: 1_400, at: 2_000 });
    expect(after(double, "set-opening", { opening: "d", type: "sliding" }).openings.get("d")).toMatchObject({ type: "sliding", width: 900 });
    const wide = after(plan, "set-opening", { opening: "d", width: 1_000 });
    expect(after(wide, "set-opening", { opening: "d", type: "double" }).openings.get("d")).toMatchObject({ type: "double", width: 1_000 });
    expect(after(plan, "set-opening", { opening: "d", type: "double", width: 1_600 }).openings.get("d")).toMatchObject({ width: 1_600 });
  });

  test("keeps the width of a door that has no space for the usual one", () => {
    const tight = withOpening(rectangle, "d", TOP, 500, "door");
    expect(after(tight, "set-opening", { opening: "d", type: "double" }).openings.get("d")).toMatchObject({ type: "double", width: 900, at: 500 });
  });

  test("finds the hinges again after a double door", () => {
    const right = after(plan, "set-opening", { opening: "d", hinges: "end" });
    const back = after(after(right, "set-opening", { opening: "d", type: "double" }), "set-opening", { opening: "d", type: "single" });
    expect(back.openings.get("d")).toEqual(right.openings.get("d"));
  });

  test("is refused without space, or for the wrong kind", () => {
    expect(refusal(plan, "set-opening", { opening: "d", width: 5_000 })).toMatchObject({ code: "impossible", reason: "no-space-door" });
    expect(refusal(plan, "set-opening", { opening: "d", aboveFloor: 100 })).toMatchObject({ code: "invalid-input" });
    expect(refusal(plan, "set-opening", { opening: "a", type: "double" })).toMatchObject({ code: "invalid-input" });
    expect(refusal(plan, "set-opening", { opening: "x", width: 900 })).toMatchObject({ code: "unknown-element", id: "x" });
  });
});

describe("delete-openings", () => {
  test("deletes them, leaves the walls alone, and one undo brings them back", () => {
    const plan = withOpening(withOpening(withLock(rectangle, TOP), "d", TOP, 2_000, "door"), "a", TOP, 6_000);
    const session = new Session(plan);
    const answer = session.run({ commands: [call("delete-openings", { openings: ["d", "a"] })], origin: { kind: "user" } });
    expect(answer).toMatchObject({ status: "accepted", results: [{ created: [], removed: ["d", "a"] }] });
    expect(session.plan.openings.size).toBe(0);
    expect(session.plan.walls).toBe(plan.walls);
    session.undo();
    expect(session.plan).toBe(plan);
    expect(refusal(plan, "delete-openings", { openings: ["d", "x"] })).toMatchObject({ code: "unknown-element", id: "x" });
  });
});

describe("walls with openings", () => {
  const plan = withOpening(withOpening(rectangle, "d", TOP, 2_000, "door"), "a", TOP, 6_000);

  test("split beside an opening, which stays in its half", () => {
    const next = after(plan, "split-wall", { wall: TOP, distance: 4_000, newWall: "half" });
    expect(next.openings.get("d")).toBe(plan.openings.get("d"));
    expect(next.openings.get("a")).toEqual({ ...plan.openings.get("a"), wall: "half", at: 2_000 });
    // Right at its edge.
    expect(after(plan, "split-wall", { wall: TOP, distance: 5_400, newWall: "half" }).openings.get("a")).toMatchObject({ wall: "half", at: 600 });
  });

  test("don't split through an opening", () => {
    for (const distance of [5_410, 6_000, 6_590]) {
      expect(refusal(plan, "split-wall", { wall: TOP, distance })).toEqual({
        code: "impossible", message: "There is an opening here.", reason: "in-the-way", wall: TOP, opening: "a",
      });
    }
  });

  test("take their openings with them when they are deleted", () => {
    const more = withOpening(plan, "b", BOTTOM, 4_000);
    const ran = run(more, "delete-walls", { walls: [TOP] });
    if ("refusal" in ran) throw new Error(ran.refusal.message);
    expect([...ran.plan.openings.keys()]).toEqual(["b"]);
    expect(ran.result.removed).toEqual(expect.arrayContaining([TOP, "d", "a"]));
  });

  test("are all gone when the plan starts again", () => {
    expect(after(plan, "start-plan", { shape: "rectangle" }).openings.size).toBe(0);
  });
});

test("describe-plan lists openings with their distances, and where there is space", () => {
  const plan = withOpening(withOpening(partitioned(), "d", TOP, 2_000, "door"), "a", TOP, 6_000);
  const { openings, freeSpaces } = describePlan(plan);
  expect(openings).toEqual([
    { ...plan.openings.get("d"), before: 1_550, after: 1_515 },
    { ...plan.openings.get("a"), before: 1_365, after: 3_400 },
  ]);
  expect(freeSpaces.filter(({ wall }) => wall === TOP)).toEqual([
    { wall: TOP, from: 0, to: 1_550 },
    { wall: TOP, from: 2_450, to: 3_965 },
    { wall: TOP, from: 4_035, to: 5_400 },
    { wall: TOP, from: 6_600, to: 10_000 },
  ]);
});
