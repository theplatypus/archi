// The commands of contracts/commands.md of doors-and-windows.
import { describe, expect, test } from "vitest";
import { type Opening, type Plan, type Window } from "../../src/core";
import { type CommandName, type InputOf, call } from "../../src/core/commands/registry";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, turnedRound, withLock, withOpening, withWall, OneFloor, runOn, describeOn } from "./build";

const run = <Name extends CommandName>(plan: Plan, name: Name, input: InputOf<Name>) => runOn(plan, call(name, input));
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
      id: "o1", wall: TOP, at, kind: "door", width: 900, height: 2_100, bottom: 0, type: "single", hinges: "start", opensTo: "right",
    });
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "window" }))).toEqual({
      id: "o1", wall: TOP, at, kind: "window", width: 1_200, height: 1_200, bottom: 900, type: "double", hinges: "start", opensTo: "right", alsoTilts: false,
    });
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "plain" }))).toEqual({ id: "o1", wall: TOP, at, kind: "plain", width: 900, height: 2_100, bottom: 0 });
    expect(one(after(rectangle, "place-opening", { wall: TOP, at, kind: "door", type: "double" }))).toMatchObject({ type: "double", width: 1_400 });
  });

  test("takes other sizes, a side, hinges and an id", () => {
    const input = { wall: LEFT, at: 4_000, kind: "door", width: 800, height: 2_000, type: "sliding", hinges: "end", opensTo: "left" } as const;
    const ran = run(rectangle, "place-opening", { ...input, newOpening: "front" });
    if ("refusal" in ran) throw new Error(ran.refusal.message);
    expect(ran.plan.openings.get("front")).toEqual({ id: "front", bottom: 0, ...input });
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
      { wall: TOP, at, kind: "door", bottom: 100 },
      { wall: TOP, at, kind: "door", aboveFloor: -1 },
      { wall: TOP, at, kind: "plain", aboveFloor: 10_001 },
      { wall: TOP, at, kind: "window", type: "folding" },
      { wall: TOP, at, kind: "window", alsoTilts: "yes" },
      { wall: TOP, at, kind: "door", type: "tilting" },
      { wall: TOP, at, kind: "door", alsoTilts: false },
      { wall: TOP, at, kind: "plain", opensTo: "left" },
      { wall: TOP, at, kind: "door", width: 299 },
      { wall: TOP, at, kind: "door", height: 10_001 },
      { wall: TOP, at, kind: "window", aboveFloor: -1 },
      { wall: TOP, at: -1, kind: "window" },
      { wall: TOP, at, kind: "window", locked: true },
    ]) {
      expect(runOn(rectangle, { name: "place-opening", input })).toMatchObject({ refusal: { code: "invalid-input" } });
    }
  });
});

describe("move-opening", () => {
  const plan = withOpening(withOpening(rectangle, "d", TOP, 2_000, "door"), "a", TOP, 6_000);

  test("moves it to an exact place, on its wall or another one", () => {
    expect(after(plan, "move-opening", { opening: "d", at: 3_000 }).openings.get("d")).toMatchObject({ wall: TOP, at: 3_000, width: 900, opensTo: "right" });
    const moved = after(plan, "move-opening", { opening: "d", wall: LEFT, at: 3_000, opensTo: "left" });
    expect(moved.openings.get("d")).toMatchObject({ wall: LEFT, at: 3_000, hinges: "start", opensTo: "left" });
    expect(after(plan, "move-opening", { opening: "a", wall: LEFT, at: 3_000 }).openings.get("a")).toMatchObject({ wall: LEFT, bottom: 900 });
  });

  test("is refused exactly where there is no space, and pushes nothing", () => {
    expect(refusal(plan, "move-opening", { opening: "d", at: 5_000 })).toMatchObject({ reason: "no-space-window", opening: "a" });
    expect(refusal(plan, "move-opening", { opening: "d", at: 400 })).toMatchObject({ reason: "no-space-door", opening: "d" });
  });

  test("refuses what doesn't exist or doesn't fit the kind", () => {
    expect(refusal(plan, "move-opening", { opening: "x", at: 3_000 })).toEqual({ code: "unknown-element", message: "The plan has no opening x.", id: "x" });
    expect(refusal(plan, "move-opening", { opening: "d", wall: "w9", at: 3_000 })).toMatchObject({ code: "unknown-element", id: "w9" });
    const gap = withOpening(rectangle, "g", TOP, 3_000, "plain");
    expect(refusal(gap, "move-opening", { opening: "g", at: 3_100, opensTo: "left" })).toMatchObject({ code: "invalid-input" });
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
    expect(next.openings.get("a")).toEqual({ ...plan.openings.get("a"), height: 600, bottom: 1_500 });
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
    expect(refusal(plan, "set-opening", { opening: "d", alsoTilts: true })).toMatchObject({ code: "invalid-input" });
    expect(refusal(plan, "set-opening", { opening: "x", width: 900 })).toMatchObject({ code: "unknown-element", id: "x" });
  });
});

const TYPES = ["single", "double", "sliding", "tilting", "fixed"] as const;
const windowIn = (plan: Plan, id = "o1"): Window => {
  const opening = plan.openings.get(id);
  if (opening?.kind !== "window") throw new Error(`The plan has no window ${id}.`);
  return opening;
};

describe("the height above the floor", () => {
  const kinds = ["door", "window", "plain"] as const;

  test.each(kinds)("of a %s is given when it is placed, and changed later", (kind) => {
    const placed = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind, aboveFloor: 250 });
    expect(one(placed)).toMatchObject({ kind, bottom: 250 });
    const back = after(placed, "set-opening", { opening: "o1", aboveFloor: 0 });
    expect(back.openings.get("o1")).toEqual({ ...one(placed), bottom: 0 });
  });

  test("stays when the opening moves, and when something else changes", () => {
    for (const kind of kinds) {
      const plan = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind, aboveFloor: 250 });
      expect(one(after(plan, "move-opening", { opening: "o1", wall: LEFT, at: 4_000 }))).toMatchObject({ wall: LEFT, bottom: 250 });
      expect(one(after(plan, "set-opening", { opening: "o1", height: 700, width: 800 }))).toMatchObject({ height: 700, bottom: 250 });
      expect(one(after(plan, "move-wall", { wall: TOP, distance: -500 }))).toMatchObject({ bottom: 250 });
    }
  });

  test("is described as the user sees it: always for a window, and for the others when it isn't 0", () => {
    const heights = (aboveFloor?: number) =>
      kinds.map((kind) => {
        const plan = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind, ...(aboveFloor === undefined ? {} : { aboveFloor }) });
        const [described] = describeOn(plan).openings;
        expect(described).not.toHaveProperty("bottom");
        return described && "aboveFloor" in described ? described.aboveFloor : undefined;
      });
    expect(heights()).toEqual([undefined, 900, undefined]);
    expect(heights(0)).toEqual([undefined, 0, undefined]);
    expect(heights(120)).toEqual([120, 120, 120]);
  });

  test("counts for what covers it and for the ceiling, for a door too", () => {
    const door = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind: "door" });
    const withChest = after(door, "place-piece", { kind: "chest-of-drawers", place: { wall: TOP, side: "right", at: 3_000 }, height: 800 });
    const about = (plan: Plan) => [describeOn(plan).coverings.length, describeOn(plan).tooTall.length];
    expect(about(withChest)).toEqual([1, 0]);
    expect(about(after(withChest, "set-opening", { opening: "o1", aboveFloor: 800 }))).toEqual([0, 1]);
  });
});

describe("how a window opens", () => {
  const placed = (plan: Plan, wall: string, at = 2_000, more: Partial<InputOf<"place-opening">> = {}) =>
    windowIn(after(plan, "place-opening", { wall, at, kind: "window", ...more }));
  /** Two rooms, a wall without a room on the left, and one that stands free outside. */
  const plan = withWall(partitioned(), "free", [0, 12_000], [8_000, 12_000]);

  test("is chosen when it is placed, in every type", () => {
    for (const type of TYPES) {
      const given = { type, hinges: "end", opensTo: "left", alsoTilts: true } as const;
      expect(placed(rectangle, TOP, 2_000, given)).toMatchObject({ ...given, width: 1_200, height: 1_200, bottom: 900 });
    }
  });

  test("has its hinges on the side of the nearest neighbour", () => {
    expect(placed(rectangle, TOP, 2_000).hinges).toBe("start");
    expect(placed(rectangle, TOP, 8_000).hinges).toBe("end");
  });

  test("is into the room, whichever way the wall was drawn", () => {
    for (const wall of [TOP, RIGHT, BOTTOM, LEFT]) {
      expect(placed(rectangle, wall).opensTo).toBe("right");
      expect(placed(turnedRound(rectangle), wall).opensTo).toBe("left");
      expect(placed(rectangle, wall, 2_000, { opensTo: "left" }).opensTo).toBe("left");
    }
  });

  test("is to the right between two rooms, and without a room", () => {
    for (const wall of ["p", "free"]) {
      expect(placed(plan, wall).opensTo).toBe("right");
      expect(placed(plan, wall, 2_000, { opensTo: "left" }).opensTo).toBe("left");
    }
  });

  test("changes alone: its sizes, its place and its other settings stay", () => {
    let now = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind: "window", width: 1_400, type: "single", hinges: "end", opensTo: "left", alsoTilts: true });
    const first = windowIn(now);
    for (const type of [...TYPES, ...TYPES.toReversed()]) {
      now = after(now, "set-opening", { opening: "o1", type });
      expect(windowIn(now)).toEqual({ ...first, type });
    }
    expect(windowIn(now)).toEqual(first);
    // Also the usual widths of doors, which mean nothing for a window.
    for (const width of [900, 1_400]) {
      const plain = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind: "window", width });
      for (const type of TYPES) expect(windowIn(after(plain, "set-opening", { opening: "o1", type })).width).toBe(width);
    }
  });

  test("keeps for later what its type doesn't use", () => {
    const fixed = after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind: "window", type: "fixed" });
    const set = after(fixed, "set-opening", { opening: "o1", hinges: "end", opensTo: "left", alsoTilts: true });
    expect(windowIn(set)).toMatchObject({ type: "fixed", hinges: "end", opensTo: "left", alsoTilts: true });
    expect(windowIn(after(set, "set-opening", { opening: "o1", alsoTilts: false })).alsoTilts).toBe(false);
  });

  test("gives no undo step when nothing changes", () => {
    const session = new OneFloor(after(rectangle, "place-opening", { wall: TOP, at: 3_000, kind: "window" }));
    session.run({ commands: [call("set-opening", { opening: "o1", type: "double", alsoTilts: false })], origin: { kind: "user" } });
    expect(session.history.done).toHaveLength(0);
  });

  describe("after it moves", () => {
    const moved = (from: Plan, wall: string, opensTo: "left" | "right", to: InputOf<"move-opening">) =>
      windowIn(after(after(from, "place-opening", { wall, at: 2_000, kind: "window", opensTo }), "move-opening", to)).opensTo;
    /** The rectangle with the wall at the bottom drawn the other way, so that the room is on its left. */
    const bottom = turnedRound(rectangle).walls.get(BOTTOM);
    if (!bottom) throw new Error("There is no wall at the bottom.");
    const mixed: Plan = { ...plan, walls: new Map(plan.walls).set(BOTTOM, bottom) };

    test.each([
      ["along its wall, as it was", TOP, "left", { at: 3_000 }, "left"],
      ["along its wall, named again", TOP, "left", { wall: TOP, at: 3_000 }, "left"],
      ["into the room, still into it", TOP, "right", { wall: BOTTOM, at: 2_000 }, "left"],
      ["out of the room, still out of it", TOP, "left", { wall: BOTTOM, at: 2_000 }, "right"],
      ["out of the room, to a wall drawn the same way", TOP, "left", { wall: LEFT, at: 2_000 }, "left"],
      ["to a wall between two rooms, to the right", TOP, "left", { wall: "p", at: 2_000 }, "right"],
      ["to a wall without a room, to the right", TOP, "left", { wall: "free", at: 2_000 }, "right"],
      ["from a wall between two rooms, into the room", "p", "left", { wall: TOP, at: 2_000 }, "right"],
      ["from a wall without a room, into the room", "free", "right", { wall: BOTTOM, at: 2_000 }, "left"],
      ["with a given side, to that side", TOP, "right", { wall: BOTTOM, at: 2_000, opensTo: "right" }, "right"],
      ["with a given side, along its wall", TOP, "right", { at: 2_500, opensTo: "left" }, "left"],
    ] as const)("%s", (_name, wall, opensTo, to, expected) => {
      expect(moved(mixed, wall, opensTo, { opening: "o1", ...to })).toBe(expected);
    });

    test("only its side changes, and a door keeps its own", () => {
      const window = after(mixed, "place-opening", { wall: TOP, at: 2_000, kind: "window", type: "sliding", hinges: "end", alsoTilts: true });
      expect(windowIn(after(window, "move-opening", { opening: "o1", wall: BOTTOM, at: 2_500 }))).toEqual({ ...windowIn(window), wall: BOTTOM, at: 2_500, opensTo: "left" });
      const door = after(mixed, "place-opening", { wall: TOP, at: 2_000, kind: "door" });
      expect(one(after(door, "move-opening", { opening: "o1", wall: BOTTOM, at: 2_500 }))).toMatchObject({ opensTo: "right" });
    });
  });

  test("stays when walls, rooms and the window's sizes change", () => {
    const start = after(rectangle, "place-opening", { wall: TOP, at: 2_000, kind: "window", opensTo: "left" });
    const same = (next: Plan) => expect(windowIn(next)).toMatchObject({ opensTo: "left", hinges: "start", type: "double", alsoTilts: false });
    same(after(start, "set-opening", { opening: "o1", width: 600 }));
    same(after(start, "move-wall", { wall: TOP, distance: 500 }));
    same(after(start, "split-wall", { wall: TOP, distance: 1_000 }));
    same(after(start, "delete-walls", { walls: [BOTTOM] }));
  });

  test.each([
    ["door", { type: "tilting" }, "A door has no such setting.", "type: tilting is only for a window"],
    ["door", { type: "fixed" }, "A door has no such setting.", "type: fixed is only for a window"],
    ["door", { alsoTilts: false }, "A door has no such setting.", "alsoTilts: only for a window"],
    ["plain", { type: "single" }, "A plain opening has no such setting.", "type: only for a door or a window"],
    ["plain", { hinges: "end" }, "A plain opening has no such setting.", "hinges: only for a door or a window"],
    ["plain", { opensTo: "left" }, "A plain opening has no such setting.", "opensTo: only for a door or a window"],
    ["plain", { alsoTilts: true }, "A plain opening has no such setting.", "alsoTilts: only for a window"],
  ] as const)("is refused for a %s with %o", (kind: Opening["kind"], given, message, issue) => {
    const expected = { code: "invalid-input", message, issues: [issue] };
    expect(refusal(rectangle, "place-opening", { wall: TOP, at: 3_000, kind, ...given })).toEqual(expected);
    expect(refusal(withOpening(rectangle, "o", TOP, 3_000, kind), "set-opening", { opening: "o", ...given })).toEqual(expected);
  });
});

describe("delete-openings", () => {
  test("deletes them, leaves the walls alone, and one undo brings them back", () => {
    const plan = withOpening(withOpening(withLock(rectangle, TOP), "d", TOP, 2_000, "door"), "a", TOP, 6_000);
    const session = new OneFloor(plan);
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
  const { openings, freeSpaces } = describeOn(plan);
  const asDescribed = (id: string) => {
    const { bottom: _bottom, ...others } = plan.openings.get(id) as Opening;
    return others;
  };
  expect(openings).toEqual([
    { ...asDescribed("d"), before: 1_550, after: 1_515 },
    { ...asDescribed("a"), aboveFloor: 900, before: 1_365, after: 3_400 },
  ]);
  expect(freeSpaces.filter(({ wall }) => wall === TOP)).toEqual([
    { wall: TOP, from: 0, to: 1_550 },
    { wall: TOP, from: 2_450, to: 3_965 },
    { wall: TOP, from: 4_035, to: 5_400 },
    { wall: TOP, from: 6_600, to: 10_000 },
  ]);
});
