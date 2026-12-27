// The four commands for furniture, and what describe-plan says about it. See contracts/commands.md of furniture.
import { describe, expect, test } from "vitest";
import { type Call, type InputOf, type Plan, call } from "../../src/core";
import { describe as describePlan } from "../../src/core/commands/describe-plan";
import { runCommand } from "../../src/core/commands/registry";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, pieceOf, rectangle, withLock, withOpening, withPiece, withWall } from "./build";

function run(plan: Plan, command: Call) {
  const ran = runCommand(plan, command);
  if ("refusal" in ran) throw new Error(JSON.stringify(ran.refusal));
  return ran;
}
const after = (plan: Plan, command: Call) => run(plan, command).plan;
function refusal(plan: Plan, command: Call) {
  const ran = runCommand(plan, command);
  if (!("refusal" in ran)) throw new Error("It was accepted.");
  return ran.refusal;
}
const place = (input: InputOf<"place-piece">) => call("place-piece", input);
const set = (input: Omit<InputOf<"set-piece">, "piece">) => call("set-piece", { piece: "f1", ...input });

describe("place-piece", () => {
  test("puts the first usual size at a point, with its back towards the top", () => {
    const { plan, result } = run(rectangle, place({ kind: "wall-cabinet", place: { x: 5_000, y: 175 } }));
    expect(result).toEqual({ created: ["f1"], removed: [] });
    expect(pieceOf(plan, "f1")).toEqual({ id: "f1", kind: "wall-cabinet", x: 5_000, y: 175, angle: 0, width: 600, depth: 350, height: 700, aboveFloor: 1_450 });
  });

  test("takes every size, a name and an id", () => {
    const given = { width: 800, depth: 500, height: 850, aboveFloor: 20, name: " Desk " };
    expect(pieceOf(after(rectangle, place({ kind: "table", place: { x: 5_000, y: 4_000, angle: -90 }, newPiece: "desk", ...given })), "desk")).toEqual({
      id: "desk", kind: "table", x: 5_000, y: 4_000, angle: 270, ...given, name: "Desk",
    });
  });

  test("takes the missing one of width and depth from the first usual size", () => {
    const size = (given: object) => {
      const { width, depth } = pieceOf(after(rectangle, place({ kind: "coffee-table", place: { x: 5_000, y: 4_000 }, ...given })), "f1");
      return [width, depth];
    };
    expect(size({ width: 900 })).toEqual([900, 600]);
    expect(size({ depth: 700 })).toEqual([1_100, 700]);
  });

  test("an empty name is no name", () => {
    expect(pieceOf(after(rectangle, place({ kind: "sofa", place: { x: 5_000, y: 4_000 }, name: " " })), "f1")).not.toHaveProperty("name");
  });

  // Walls of the rectangle turn right, so their right side is the inside.
  test.each([
    [TOP, { x: 3_000, y: 300 }, 0],
    [RIGHT, { x: 9_700, y: 3_000 }, 90],
    [BOTTOM, { x: 7_000, y: 7_700 }, 180],
    [LEFT, { x: 300, y: 5_000 }, 270],
  ])("against %s, its back touches the wall and it faces the room", (wall, middle, angle) => {
    expect(pieceOf(after(rectangle, place({ kind: "wardrobe", place: { wall, side: "right", at: 3_000 } })), "f1")).toMatchObject({ ...middle, angle });
  });

  test("against the left side of a wall, it is outside, beyond the thickness", () => {
    expect(pieceOf(after(rectangle, place({ kind: "bench", place: { wall: TOP, side: "left", at: 3_000 } })), "f1")).toMatchObject({ x: 3_000, y: -475, angle: 180 });
  });

  test("against both sides of a partition and of a slanted wall", () => {
    const against = (plan: Plan, wall: string, side: "left" | "right") => after(plan, place({ kind: "wardrobe", place: { wall, side, at: 3_000 } }));
    expect(pieceOf(against(partitioned(), "p", "right"), "f1")).toMatchObject({ x: 3_665, y: 3_000, angle: 90 });
    expect(pieceOf(against(partitioned(), "p", "left"), "f1")).toMatchObject({ x: 4_335, y: 3_000, angle: 270 });
    const slanted = withWall(rectangle, "s", [2_000, 1_000], [7_000, 6_000]);
    expect(pieceOf(against(slanted, "s", "left"), "f1").angle).toBeCloseTo(225, 9);
    expect(pieceOf(against(slanted, "s", "right"), "f1").angle).toBeCloseTo(45, 9);
  });

  test("a copy has all the values of the original, and another id", () => {
    const plan = withPiece(rectangle, "f1", 2_000, 2_000, { kind: "table", angle: 30, width: 1_234, name: "Desk" });
    const { id: _id, x, y, angle, ...same } = pieceOf(plan, "f1");
    const { plan: next, result } = run(plan, place({ ...same, place: { x: x + 2_000, y, angle } }));
    expect(result.created).toEqual(["f2"]);
    expect(pieceOf(next, "f2")).toEqual({ ...pieceOf(plan, "f1"), id: "f2", x: 4_000 });
  });

  test("goes exactly there, or is refused with the piece and the wall", () => {
    expect(refusal(rectangle, place({ kind: "wardrobe", place: { x: 5_000, y: 200 } }))).toEqual({
      code: "impossible", message: "No space for the wardrobe.", reason: "no-space-piece", piece: "f1", wall: TOP,
    });
    expect(refusal(rectangle, place({ kind: "wardrobe", place: { wall: TOP, side: "right", at: 100 } }))).toMatchObject({ reason: "no-space-piece", wall: LEFT });
  });

  test("never moves another piece, and can overlap it", () => {
    const plan = withPiece(rectangle, "f1", 5_000, 4_000);
    const next = after(plan, place({ kind: "sofa", place: { x: 5_000, y: 4_100 } }));
    expect(pieceOf(next, "f1")).toBe(pieceOf(plan, "f1"));
  });

  test("a locked wall and an opening are no reason to refuse", () => {
    const plan = withLock(withOpening(rectangle, "o1", TOP, 5_000, "door"), TOP);
    const next = after(plan, place({ kind: "wardrobe", place: { wall: TOP, side: "right", at: 5_000 } }));
    expect(describePlan(next).coverings).toEqual([{ piece: "f1", opening: "o1", message: "The wardrobe is in front of the door" }]);
    expect(next.walls).toBe(plan.walls);
    expect(next.openings).toBe(plan.openings);
  });

  test("refuses unknown walls, ids in use, and inputs that make no sense", () => {
    expect(refusal(rectangle, place({ kind: "sofa", place: { wall: "w9", side: "left", at: 0 } }))).toMatchObject({ code: "unknown-element", id: "w9" });
    expect(refusal(withPiece(rectangle, "f1", 5_000, 4_000), place({ kind: "sofa", place: { x: 0, y: 0 }, newPiece: "f1" }))).toMatchObject({ code: "invalid-input" });
    const there = { x: 5_000, y: 4_000 };
    for (const input of [
      { kind: "throne", place: there },
      { kind: "sofa" },
      { kind: "sofa", place: { ...there, wall: TOP, side: "left", at: 0 } },
      { kind: "sofa", place: { wall: TOP, at: 0 } },
      { kind: "sofa", place: there, width: 99 },
      { kind: "sofa", place: there, depth: 10_001 },
      { kind: "sofa", place: there, height: 9 },
      { kind: "sofa", place: there, aboveFloor: -1 },
      { kind: "sofa", place: there, name: "x".repeat(61) },
      { kind: "sofa", place: { x: 5_000, y: Number.NaN } },
      { kind: "sofa", place: there, locked: true },
    ]) {
      expect(refusal(rectangle, { name: "place-piece", input })).toMatchObject({ code: "invalid-input" });
    }
  });
});

describe("move-piece", () => {
  const plan = withPiece(rectangle, "f1", 5_000, 4_000, { angle: 30, name: "Old one" });
  const move = (place: InputOf<"move-piece">["place"]) => call("move-piece", { piece: "f1", place });

  test("keeps the angle that isn't named, and everything else", () => {
    expect(pieceOf(after(plan, move({ x: 6_000, y: 3_000 })), "f1")).toEqual({ ...pieceOf(plan, "f1"), x: 6_000, y: 3_000 });
  });

  test("turns around the middle", () => {
    expect(pieceOf(after(plan, move({ x: 5_000, y: 4_000, angle: 390 + 15 })), "f1")).toEqual({ ...pieceOf(plan, "f1"), angle: 45 });
  });

  test("goes against a wall with its own depth", () => {
    expect(pieceOf(after(plan, move({ wall: RIGHT, side: "right", at: 4_000 })), "f1")).toMatchObject({ x: 9_700, y: 4_000, angle: 90 });
  });

  test("is refused in a wall, and for a piece that doesn't exist", () => {
    expect(refusal(plan, move({ x: 0, y: 4_000 }))).toMatchObject({ reason: "no-space-piece", message: "No space for Old one.", piece: "f1", wall: LEFT });
    expect(refusal(plan, call("move-piece", { piece: "f9", place: { x: 0, y: 0 } }))).toEqual({ code: "unknown-element", message: "The plan has no piece f9.", id: "f9" });
  });

  test("to where it is changes nothing", () => {
    expect(after(plan, move({ x: 5_000, y: 4_000 }))).toBe(plan);
  });
});

describe("set-piece", () => {
  // Its left side is at 4,250, its back at 3,700.
  const plan = withPiece(rectangle, "f1", 5_000, 4_000);
  const against = withPiece(rectangle, "f1", 5_000, 300);

  test("only changes what is named", () => {
    expect(pieceOf(after(plan, set({ height: 1_800, aboveFloor: 50 })), "f1")).toEqual({ ...pieceOf(plan, "f1"), height: 1_800, aboveFloor: 50 });
  });

  test.each([
    [undefined, 5_000, 4_000],
    ["middle", 5_000, 4_000],
    ["left", 5_100, 4_000],
    ["right", 4_900, 4_000],
    ["back", 5_000, 4_050],
    ["front", 5_000, 3_950],
  ] as const)("keeps %s in place", (keeps, x, y) => {
    expect(pieceOf(after(plan, set({ width: 1_700, depth: 700, ...(keeps ? { keeps } : {}) })), "f1")).toMatchObject({ width: 1_700, depth: 700, x, y });
  });

  test("keeps a side of a turned piece", () => {
    const turned = withPiece(rectangle, "f1", 5_000, 4_000, { angle: 90 });
    expect(pieceOf(after(turned, set({ width: 1_700, keeps: "left" })), "f1")).toMatchObject({ x: 5_000, y: 4_100 });
    expect(pieceOf(after(turned, set({ depth: 700, keeps: "back" })), "f1")).toMatchObject({ x: 4_950, y: 4_000 });
  });

  test("keeps the back at the wall it touches, unless told otherwise", () => {
    expect(pieceOf(after(against, set({ depth: 800 })), "f1")).toMatchObject({ x: 5_000, y: 400 });
    expect(pieceOf(after(against, set({ depth: 400 })), "f1")).toMatchObject({ x: 5_000, y: 200 });
    expect(pieceOf(after(against, set({ depth: 400, keeps: "middle" })), "f1")).toMatchObject({ x: 5_000, y: 300 });
    expect(refusal(against, set({ depth: 800, keeps: "middle" }))).toMatchObject({ reason: "no-space-piece", wall: TOP });
  });

  test("gives, changes and removes a name", () => {
    const named = after(plan, set({ name: "Old one" }));
    expect(pieceOf(named, "f1").name).toBe("Old one");
    expect(pieceOf(after(named, set({ width: 1_000 })), "f1").name).toBe("Old one");
    expect(pieceOf(after(named, set({ name: "" })), "f1")).toEqual(pieceOf(plan, "f1"));
  });

  test("doesn't change the kind, and doesn't know every piece", () => {
    expect(refusal(plan, { name: "set-piece", input: { piece: "f1", kind: "sofa" } })).toMatchObject({ code: "invalid-input" });
    expect(refusal(plan, call("set-piece", { piece: "f2", width: 500 }))).toMatchObject({ code: "unknown-element", id: "f2" });
  });
});

test("delete-pieces removes them and moves nothing", () => {
  const plan = withPiece(withPiece(withPiece(rectangle, "f1", 2_000, 2_000), "f2", 5_000, 2_000), "f3", 8_000, 2_000);
  const { plan: next, result } = run(plan, call("delete-pieces", { pieces: ["f1", "f3"] }));
  expect(result).toEqual({ created: [], removed: ["f1", "f3"] });
  expect([...next.pieces.values()]).toEqual([pieceOf(plan, "f2")]);
  expect(refusal(plan, call("delete-pieces", { pieces: ["f1", "f9"] }))).toMatchObject({ code: "unknown-element", id: "f9" });
});

test("a new plan has no pieces, and says which are gone", () => {
  const { plan, result } = run(withPiece(partitioned(), "f1", 2_000, 2_000), call("start-plan", { shape: "rectangle" }));
  expect(plan.pieces.size).toBe(0);
  expect(result.removed).toContain("f1");
});

describe("describe-plan", () => {
  test("lists pieces with their room, by name or with the default one, or without one outside", () => {
    let plan = after(partitioned(), call("name-room", { x: 1_000, y: 1_000, name: "Kitchen" }));
    plan = withPiece(withPiece(withPiece(plan, "f1", 1_000, 1_000), "f2", 8_000, 1_000, { name: "Old one" }), "f3", 12_000, 1_000);
    const { pieces, rooms } = describePlan(plan);
    const other = rooms.find(({ name }) => name !== "Kitchen")?.name;
    expect(pieces).toEqual([{ ...pieceOf(plan, "f1"), room: "Kitchen" }, { ...pieceOf(plan, "f2"), room: other }, pieceOf(plan, "f3")]);
    expect(pieces[2]).not.toHaveProperty("room");
  });

  test("lists every kind, with the first choice first", () => {
    const { pieceKinds } = describePlan(rectangle);
    expect(pieceKinds).toHaveLength(39);
    expect(pieceKinds.find(({ kind }) => kind === "coffee-table")).toEqual({ kind: "coffee-table", sizes: [[1_100, 600], [600, 600], [900, 500], [1_200, 700]], height: 400, aboveFloor: 0 });
  });
});
