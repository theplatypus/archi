// The commands for steps and levels. See contracts/commands.md of levels.
import { describe, expect, test } from "vitest";
import { type CommandResult, type Plan, type Refusal, computed, homeOf, levelAt, levelsIn } from "../../src/core";
import { runCommand } from "../../src/core/commands/registry";
import { BOTTOM, LEFT, RIGHT, TOP, describeOn, partitioned, rectangle, runOn, withLevels, withLock, withOpening, withPiece, withStep, withWall } from "./build";

function ran(plan: Plan, name: string, input: object): { readonly plan: Plan; readonly result: CommandResult } {
  const found = runOn(plan, { name, input });
  if ("refusal" in found) throw new Error(JSON.stringify(found.refusal));
  return found;
}
const after = (plan: Plan, name: string, input: object) => ran(plan, name, input).plan;
function refusal(plan: Plan, name: string, input: object): Refusal {
  const found = runOn(plan, { name, input });
  if (!("refusal" in found)) throw new Error(`${name} was accepted.`);
  return found.refusal;
}
const along = (wall: string, distance: number) => ({ wall, distance });
const pointsOf = (plan: Plan, id = "t1") => plan.steps.get(id)?.points.map(({ x, y }) => [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0]);
const heightAt = (plan: Plan, x: number, y: number) => levelAt(plan, { x, y })?.height;

/** From the top wall to the one at the bottom, which goes from right to left. */
const ACROSS = { points: [along(TOP, 3_000), along(BOTTOM, 7_000)] };
const across = withStep(rectangle, "t1", [[3_000, 0], [3_000, 8_000]], TOP, BOTTOM);
const SQUARE = [[6_000, 2_000], [8_000, 2_000], [8_000, 4_000], [6_000, 4_000]] as const;
const platform = withStep(rectangle, "t1", SQUARE);
const CROSS = { code: "impossible", reason: "steps-cross", message: "Steps can't cross." };
const IN_THE_WAY = { code: "impossible", reason: "step-in-the-way", message: "There is a step here.", step: "t1" };

describe("add-step", () => {
  test("from wall to wall: the smaller side is 15 cm higher, and the answer says where it is", () => {
    const { plan, result } = ran(rectangle, "add-step", ACROSS);
    expect(plan.steps.get("t1")).toEqual({ id: "t1", points: [{ x: 3_000, y: 0 }, { x: 3_000, y: 8_000 }], closed: false, from: { wall: TOP }, to: { wall: BOTTOM } });
    expect(result).toMatchObject({ created: ["t1"], removed: [] });
    expect(levelAt(plan, result.level ?? { x: NaN, y: NaN })?.height).toBe(150);
    expect([heightAt(plan, 1_000, 1_000), heightAt(plan, 9_000, 1_000)]).toEqual([150, 0]);
    expect(plan.levels).toHaveLength(1);
  });

  test("closed: its inside, or its outside when that is smaller", () => {
    const closed = (points: readonly (readonly number[])[]) => after(rectangle, "add-step", { closed: true, points: points.map(([x, y]) => ({ x, y })) });
    expect([heightAt(closed(SQUARE), 7_000, 3_000), heightAt(closed(SQUARE), 1_000, 1_000)]).toEqual([150, 0]);
    const large = closed([[500, 500], [9_500, 500], [9_500, 7_500], [500, 7_500]]);
    expect([heightAt(large, 5_000, 4_000), heightAt(large, 100, 100)]).toEqual([0, 150]);
  });

  test("the right side when both are the same size", () => {
    const halves = (top: number, bottom: number) => after(rectangle, "add-step", { points: [along(TOP, top), along(BOTTOM, bottom)] });
    // It goes down, so its right side is the one with the smaller x.
    expect([heightAt(halves(5_000, 5_000), 1_000, 1_000), heightAt(halves(5_000, 5_000), 9_000, 1_000)]).toEqual([150, 0]);
    const up = after(rectangle, "add-step", { points: [along(BOTTOM, 5_000), along(TOP, 5_000)] });
    expect([heightAt(up, 1_000, 1_000), heightAt(up, 9_000, 1_000)]).toEqual([0, 150]);
  });

  test("with points between, on another step, with another height, and with an id", () => {
    const first = after(rectangle, "add-step", { ...ACROSS, height: -300, newStep: "edge" });
    const plan = after(first, "add-step", { points: [{ step: "edge", x: 2_900, y: 4_000 }, { x: 5_000, y: 4_000 }, { x: 5_000, y: 2_000 }, along(RIGHT, 2_000)], height: 400 });
    expect(pointsOf(plan)).toEqual([[3_000, 4_000], [5_000, 4_000], [5_000, 2_000], [10_000, 2_000]]);
    expect(plan.steps.get("t1")).toMatchObject({ from: { step: "edge" }, to: { wall: RIGHT } });
    expect([heightAt(plan, 1_000, 1_000), heightAt(plan, 4_000, 1_000), heightAt(plan, 9_000, 7_000)]).toEqual([-300, 400, 0]);
  });

  test("counts from the height before it, and both sides keep a ceiling of their own", () => {
    const plan = after(withLevels(rectangle, [5_000, 4_000, 300, 2_100]), "add-step", ACROSS);
    expect(levelsIn(plan).map(({ height, ceiling }) => [height, ceiling]).sort(([a = 0], [b = 0]) => a - b)).toEqual([[300, 2_100], [450, 2_100]]);
  });

  test("keeps the height where 15 cm more would reach the ceiling or pass 3 m", () => {
    const at = (height: number, ceiling?: number) => heightAt(after(withLevels(rectangle, [5_000, 4_000, height, ceiling]), "add-step", ACROSS), 1_000, 1_000);
    expect([at(2_349), at(2_350), at(2_400), at(2_850, 2_000), at(2_900, 2_000)]).toEqual([2_499, 2_350, 2_400, 3_000, 2_900]);
  });

  test("divides nothing between a wall and one that stands free, and then gives no level", () => {
    const standing = withWall(rectangle, "s", [5_000, 3_000], [5_000, 5_000]);
    const { plan, result } = ran(standing, "add-step", { points: [along(LEFT, 4_000), along("s", 1_000)] });
    expect(result.level).toBeUndefined();
    expect(levelsIn(plan)).toHaveLength(1);
    expect(plan.levels).toEqual([]);
  });

  test("from a locked wall too, and leaves no lock", () => {
    const locked = withLock(rectangle, TOP);
    const plan = after(locked, "add-step", ACROSS);
    expect(plan.walls).toEqual(locked.walls);
    expect(plan.steps.get("t1")).not.toHaveProperty("locked");
  });

  test("is refused where it isn't possible", () => {
    const refuse = (input: object, plan = rectangle) => refusal(plan, "add-step", input);
    const other = [along(LEFT, 4_000), along(RIGHT, 4_000)];
    expect(refuse({ points: other }, across)).toMatchObject(CROSS);
    // It crosses itself.
    expect(refuse({ closed: true, points: [{ x: 1_000, y: 1_000 }, { x: 3_000, y: 3_000 }, { x: 3_000, y: 1_000 }, { x: 1_000, y: 3_000 }] })).toMatchObject({ ...CROSS, step: "t1" });
    // Back over itself.
    expect(refuse({ points: [along(TOP, 3_000), { x: 3_000, y: 5_000 }, { x: 3_010, y: 1_000 }, along(RIGHT, 1_000)] })).toMatchObject(CROSS);
    for (const [plan, points] of [
      [partitioned(), other],
      [rectangle, [along(TOP, 3_000), { x: 3_000, y: -2_000 }, along(TOP, 6_000)]],
      [withWall(rectangle, "s", [5_000, 3_000], [5_000, 5_000]), other],
    ] as const) expect(refuse({ points }, plan)).toMatchObject({ code: "impossible", reason: "step-outside", message: "A step stays inside a room." });
    expect(refuse({ closed: true, points: [{ x: 11_000, y: 0 }, { x: 12_000, y: 0 }, { x: 12_000, y: 1_000 }] })).toMatchObject({ reason: "step-outside" });
    expect(refuse({ points: [along(TOP, 3_000), { x: 3_000, y: 79 }, along(RIGHT, 79)] })).toMatchObject({ reason: "too-short" });
    expect(refuse({ points: [along(TOP, 0), along(BOTTOM, 3_000)] })).toMatchObject({ ...IN_THE_WAY });
    expect(refuse({ points: [along(TOP, 10_001), along(BOTTOM, 3_000)] })).toMatchObject({ reason: "past-the-end" });
    expect(refuse({ ...ACROSS, height: 2_500 })).toEqual({ code: "impossible", reason: "reaches-ceiling", message: "Room at +250 cm would reach the ceiling." });
  });

  test("refuses wrong inputs", () => {
    const START = "A step goes from a wall or a step to another one, or back to its start.";
    for (const [input, message] of [
      [{ points: [{ x: 1_000, y: 1_000 }, along(TOP, 3_000)] }, START],
      [{ points: [along(TOP, 3_000), { x: 1_000, y: 1_000 }] }, START],
      [{ points: [along(TOP, 3_000), along(LEFT, 3_000), along(BOTTOM, 3_000)] }, "Only the ends of a step are attached to something."],
      [{ closed: true, points: [along(TOP, 3_000), { x: 1_000, y: 1_000 }, { x: 2_000, y: 2_000 }] }, "Only the ends of a step are attached to something."],
      [{ closed: true, points: [{ x: 1_000, y: 1_000 }, { x: 2_000, y: 2_000 }] }, "A closed step has at least 3 points."],
      [{ points: [along(TOP, 3_000)] }, "Invalid inputs for add-step."],
      [{ ...ACROSS, height: 3_001 }, "Invalid inputs for add-step."],
      [{ ...ACROSS, locked: true }, "Invalid inputs for add-step."],
    ] as const) expect(refusal(rectangle, "add-step", input)).toMatchObject({ code: "invalid-input", message });
    expect(refusal(across, "add-step", { ...ACROSS, newStep: "t1" })).toMatchObject({ code: "invalid-input" });
    expect(refusal(rectangle, "add-step", { points: [along("w9", 1), along(TOP, 1)] })).toMatchObject({ code: "unknown-element", id: "w9" });
    expect(refusal(rectangle, "add-step", { points: [{ step: "t9", x: 0, y: 0 }, along(TOP, 1)] })).toMatchObject({ code: "unknown-element", message: "The plan has no step t9." });
  });
});

describe("move-step-line", () => {
  const move = (plan: Plan, distance: number, line = 1) => after(plan, "move-step-line", { step: "t1", line, distance });

  test("slides both ends along their walls: to the right with a plus", () => {
    expect(pointsOf(move(across, 500))).toEqual([[2_500, 0], [2_500, 8_000]]);
    expect(pointsOf(move(across, -500))).toEqual([[3_500, 0], [3_500, 8_000]]);
  });

  test("makes the lines beside it longer and shorter, the last one of a closed step too", () => {
    expect(pointsOf(move(platform, 500))).toEqual([[6_000, 2_500], [8_000, 2_500], [8_000, 4_000], [6_000, 4_000]]);
    expect(pointsOf(move(platform, -500, 4))).toEqual([[5_500, 2_000], [8_000, 2_000], [8_000, 4_000], [5_500, 4_000]]);
  });

  test("takes the end of another step with it, which slides in its own direction", () => {
    const both = withStep(across, "t2", [[3_000, 4_000], [10_000, 6_000]], "t1", RIGHT);
    const moved = move(both, -700);
    expect(pointsOf(moved, "t2")).toEqual([[3_700, 4_200], [10_000, 6_000]]);
  });

  test("leaves a neighbour in line behind, with a line between them, which goes again when they are in line", () => {
    const bent = withStep(rectangle, "t1", [[0, 3_000], [4_000, 3_000], [10_000, 3_000]], LEFT, RIGHT);
    const moved = move(bent, 600, 2);
    expect(pointsOf(moved)).toEqual([[0, 3_000], [4_000, 3_000], [4_000, 3_600], [10_000, 3_600]]);
    expect(pointsOf(move(moved, -600, 3))).toEqual(pointsOf(bent));
    expect(refusal(bent, "move-step-line", { step: "t1", line: 2, distance: 79 })).toMatchObject({ reason: "too-short", step: "t1" });
  });

  test("the same on the closing line of a closed step", () => {
    const closed = withStep(rectangle, "t1", [[2_000, 2_000], [4_000, 2_000], [4_000, 4_000], [1_000, 4_000], [1_000, 2_000]]);
    const moved = move(closed, 500, 5);
    expect(pointsOf(moved)).toEqual([[2_000, 2_000], [4_000, 2_000], [4_000, 4_000], [1_000, 4_000], [1_000, 2_500], [2_000, 2_500]]);
    expect(pointsOf(move(moved, -500, 5))).toHaveLength(5);
  });

  test("a free end goes along", () => {
    const open = withStep(rectangle, "t1", [[3_000, 0], [3_000, 5_000]], TOP);
    expect(pointsOf(move(open, 500))).toEqual([[2_500, 0], [2_500, 5_000]]);
  });

  test("is refused past the end of a wall, over another step or the other side, and for what isn't there", () => {
    const refuse = (plan: Plan, input: object) => refusal(plan, "move-step-line", { step: "t1", line: 1, ...input });
    for (const distance of [3_000, 3_500, -7_000]) expect(refuse(across, { distance })).toMatchObject(IN_THE_WAY);
    for (const distance of [1_921, 2_000, 2_500]) expect(refuse(platform, { distance })).toMatchObject({ reason: "too-short" });
    expect(refuse(withStep(across, "t2", [[2_000, 0], [2_000, 8_000]], TOP, BOTTOM), { distance: 1_000 })).toMatchObject(CROSS);
    expect(refuse(across, { line: 2, distance: 1 })).toMatchObject({ code: "invalid-input", message: "The step t1 has 1 line." });
    expect(refuse(platform, { line: 5, distance: 1 })).toMatchObject({ message: "The step t1 has 4 lines." });
    expect(refuse(rectangle, { distance: 1 })).toMatchObject({ code: "unknown-element" });
  });
});

describe("move-step-point", () => {
  const move = (plan: Plan, point: number, to: object) => after(plan, "move-step-point", { step: "t1", point, to });

  test("moves a point, and slides an attached end", () => {
    expect(pointsOf(move(platform, 3, { x: 9_000, y: 5_000 }))).toEqual([[6_000, 2_000], [8_000, 2_000], [9_000, 5_000], [6_000, 4_000]]);
    expect(pointsOf(move(across, 1, { x: 5_000, y: 400 }))).toEqual([[5_000, 0], [3_000, 8_000]]);
  });

  test("attaches an end to another wall or a step, and a free one too", () => {
    expect(move(across, 2, along(RIGHT, 2_000)).steps.get("t1")).toMatchObject({ points: [{ x: 3_000, y: 0 }, { x: 10_000, y: 2_000 }], to: { wall: RIGHT } });
    const open = withStep(withStep(rectangle, "t2", [[0, 6_000], [10_000, 6_000]], LEFT, RIGHT), "t1", [[3_000, 0], [3_000, 5_000]], TOP);
    expect(pointsOf(move(open, 2, { x: 3_500, y: 4_000 }))).toEqual([[3_000, 0], [3_500, 4_000]]);
    expect(move(open, 2, { x: 3_500, y: 4_000 }).steps.get("t1")).not.toHaveProperty("to");
    const joined = move(open, 2, { step: "t2", x: 3_000, y: 5_500 });
    expect(joined.steps.get("t1")).toMatchObject({ points: [{ x: 3_000, y: 0 }, { x: 3_000, y: 6_000 }], to: { step: "t2" } });
    expect(levelsIn(joined)).toHaveLength(3);
  });

  test("is refused where it isn't possible, and for what isn't there", () => {
    const refuse = (plan: Plan, input: object) => refusal(plan, "move-step-point", { step: "t1", ...input });
    expect(refuse(across, { point: 1, to: { x: -500, y: 0 } })).toMatchObject(IN_THE_WAY);
    expect(refuse(across, { point: 1, to: { step: "t1", x: 3_000, y: 4_000 } })).toMatchObject({ code: "impossible", step: "t1" });
    expect(refuse(platform, { point: 1, to: { x: 9_000, y: 3_000 } })).toMatchObject(CROSS);
    expect(refuse(platform, { point: 1, to: along(TOP, 3_000) })).toMatchObject({ code: "invalid-input" });
    expect(refuse(across, { point: 3, to: { x: 1, y: 1 } })).toMatchObject({ code: "invalid-input", message: "The step t1 has 2 points." });
  });
});

describe("what steps are attached to", () => {
  test("a wall that moves takes them along, in their own direction", () => {
    const slanted = withStep(rectangle, "t1", [[3_000, 0], [4_000, 8_000]], TOP, BOTTOM);
    expect(pointsOf(after(slanted, "move-wall", { wall: TOP, distance: -800 }))).toEqual([[2_900, -800], [4_000, 8_000]]);
    expect(pointsOf(after(across, "move-wall", { wall: RIGHT, distance: 2_000 }))).toEqual(pointsOf(across));
    const inRoom = withStep(partitioned(), "t1", [[4_000, 3_000], [10_000, 3_000]], "p", RIGHT);
    expect(pointsOf(after(inRoom, "move-wall", { wall: "p", distance: 1_000 }))?.[0]?.[0]).toBe(after(inRoom, "move-wall", { wall: "p", distance: 1_000 }).corners.get("p-a")?.x);
  });

  test("a wall can't leave one behind", () => {
    const near = withStep(rectangle, "t1", [[9_000, 0], [9_000, 8_000]], TOP, BOTTOM);
    expect(refusal(near, "move-wall", { wall: RIGHT, distance: 1_500 })).toMatchObject(IN_THE_WAY);
    expect(refusal(near, "set-size", { wall: TOP, side: "right", from: "c1", to: "c2", length: 8_900, moves: "to", keepAngles: true })).toMatchObject(IN_THE_WAY);
  });

  test("a split wall gives each to its half, and not where one is", () => {
    const split = (distance: number) => after(across, "split-wall", { wall: TOP, distance, newWall: "half" }).steps.get("t1")?.from;
    expect([split(2_000), split(4_000)]).toEqual([{ wall: "half" }, { wall: TOP }]);
    expect(refusal(across, "split-wall", { wall: TOP, distance: 3_000 })).toMatchObject(IN_THE_WAY);
    // And the half that moves takes it along.
    const plan = after(across, "split-wall", { wall: TOP, distance: 2_000, newWall: "half" });
    expect(pointsOf(after(plan, "move-wall", { wall: "half", distance: -500 }))).toEqual([[3_000, -500], [3_000, 8_000]]);
  });

  test("a deleted wall or step leaves a free end", () => {
    const both = withStep(across, "t2", [[3_000, 4_000], [10_000, 4_000]], "t1", RIGHT);
    const { plan, result } = ran(both, "delete-steps", { steps: ["t1"] });
    expect(result.removed).toEqual(["t1"]);
    expect(plan.steps.get("t2")).toEqual({ id: "t2", points: [{ x: 3_000, y: 4_000 }, { x: 10_000, y: 4_000 }], closed: false, to: { wall: RIGHT } });
    const parted = withStep(partitioned(), "t1", [[4_000, 3_000], [10_000, 3_000]], "p", RIGHT);
    const alone = after(parted, "delete-walls", { walls: ["p"] });
    expect(alone.steps.get("t1")).not.toHaveProperty("from");
    expect(levelsIn(alone)).toHaveLength(1);
    expect(refusal(rectangle, "delete-steps", { steps: ["t1"] })).toMatchObject({ code: "unknown-element" });
  });

  test("walls may cross steps, and starting again clears them", () => {
    const crossed = after(across, "add-wall", { from: along(LEFT, 4_000), to: along(RIGHT, 4_000), kind: "partition" });
    expect(crossed.steps).toBe(across.steps);
    const again = ran(withLevels(across, [1_000, 1_000, 150]), "start-plan", { shape: "rectangle" });
    expect([again.plan.steps.size, again.plan.levels.length, again.result.removed]).toEqual([0, 0, ["t1"]]);
  });
});

describe("set-level", () => {
  const set = (plan: Plan, input: object, x = 1_000, y = 1_000) => after(plan, "set-level", { x, y, ...input });

  test("changes only what is named", () => {
    const low = set(across, { height: -300 });
    expect(low.levels).toEqual([expect.objectContaining({ height: -300 })]);
    const own = set(low, { ceiling: 2_200 });
    expect(levelAt(own, { x: 1_000, y: 1_000 })).toMatchObject({ height: -300, ceiling: 2_200 });
    expect(levelAt(set(own, { height: 200 }), { x: 1_000, y: 1_000 })).toMatchObject({ height: 200, ceiling: 2_200 });
    const followed = set(own, { ceiling: "floor" });
    expect(levelAt(followed, { x: 1_000, y: 1_000 })).not.toHaveProperty("ceiling");
    expect(set(followed, { height: 0 }).levels).toEqual([]);
  });

  test("gives a whole room a height, and another room none", () => {
    const plan = set(partitioned(), { height: 200 });
    expect([heightAt(plan, 1_000, 1_000), heightAt(plan, 9_000, 1_000)]).toEqual([200, 0]);
  });

  test("is refused at the ceiling that it follows, outside, and without anything to change", () => {
    const named = { ...across, rooms: [{ name: "Living room", x: 5_000, y: 4_000 }] };
    expect(heightAt(set(named, { height: 2_499 }), 1_000, 1_000)).toBe(2_499);
    expect(refusal(named, "set-level", { x: 1_000, y: 1_000, height: 2_500 })).toEqual({ code: "impossible", reason: "reaches-ceiling", message: "Living room at +250 cm would reach the ceiling." });
    const own = set(named, { height: 2_800, ceiling: 2_000 });
    expect(refusal(own, "set-level", { x: 1_000, y: 1_000, ceiling: "floor" })).toMatchObject({ reason: "reaches-ceiling" });
    expect(refusal(named, "set-level", { x: 12_000, y: 200, height: 1 })).toMatchObject({ code: "unknown-element", message: "There is no room at 12000, 200." });
    for (const input of [{}, { height: -3_001 }, { ceiling: 999 }, { ceiling: 10_001 }]) expect(refusal(named, "set-level", { x: 1_000, y: 1_000, ...input })).toMatchObject({ code: "invalid-input" });
  });

  test("a lower ceiling of the floor names the level that it would reach", () => {
    const named = { ...across, rooms: [{ name: "Living room", x: 5_000, y: 4_000 }] };
    const lower = (plan: Plan, ceiling: number) => runCommand(homeOf(plan), { name: "set-floor", input: { floor: "s1", ceiling } });
    const high = set(named, { height: 2_300 });
    expect(lower(high, 2_301)).toHaveProperty("home");
    expect(lower(high, 2_300)).toEqual({ refusal: { code: "impossible", reason: "reaches-ceiling", message: "Living room at +230 cm would reach the ceiling.", floor: "s1" } });
    expect(lower(set(high, { ceiling: 2_000 }), 1_000)).toHaveProperty("home");
    // While the room is open too, so that closing it can't fail.
    expect(lower(after(high, "delete-walls", { walls: [RIGHT] }), 2_000)).toMatchObject({ refusal: { message: "A level at +230 cm would reach the ceiling." } });
  });
});

describe("describe-plan", () => {
  test("says nothing of levels where there are none", () => {
    const described = describeOn(withPiece(withOpening(partitioned(), "o1", TOP, 2_000, "door"), "f1", 2_000, 4_000));
    const text = JSON.stringify(described);
    for (const word of ["steps", "levels", "standsAt", "lowerSide", "bottom"]) expect(text).not.toContain(`"${word}"`);
  });

  test("gives steps with their lower side, levels, and what things stand on", () => {
    const plan = withPiece(withOpening(withOpening(withLevels(across, [1_000, 1_000, -300, 2_200]), "o1", TOP, 1_500, "door"), "o2", TOP, 7_000), "f1", 1_500, 4_000);
    const { steps, rooms, openings, pieces } = describeOn(plan);
    // Facing down, the left side is the one with the larger x.
    expect(steps).toEqual([{ ...plan.steps.get("t1"), lines: [{ length: 8_000, lowerSide: "right", difference: 300 }] }]);
    expect(rooms[0]?.levels?.toSorted((a, b) => a.height - b.height)).toEqual([
      { inside: { x: 1_500, y: 4_000 }, height: -300, area: 24, upToCeiling: 2_200, ceiling: 2_200 },
      { inside: { x: 6_500, y: 4_000 }, height: 0, area: 56, upToCeiling: 2_500 },
    ]);
    expect(openings).toMatchObject([{ id: "o1", aboveFloor: 300, standsAt: -300 }, { id: "o2", aboveFloor: 900 }]);
    expect(openings[1]).not.toHaveProperty("standsAt");
    expect(pieces).toMatchObject([{ id: "f1", aboveFloor: 0, standsAt: -300 }]);
  });

  test("gives no side for the same height, and no difference along a free end", () => {
    expect(describeOn(across).steps).toMatchObject([{ lines: [{ length: 8_000, difference: 0 }] }]);
    expect(describeOn(across).steps?.[0]?.lines[0]).not.toHaveProperty("lowerSide");
    const open = withStep(rectangle, "t1", [[3_000, 0], [3_000, 5_000]], TOP);
    expect(describeOn(open).steps?.[0]?.lines).toEqual([{ length: 5_000 }]);
  });
});

test("no command about steps changes walls or rooms", () => {
  const rooms = computed(rectangle);
  let plan = after(rectangle, "add-step", ACROSS);
  for (const [name, input] of [["move-step-line", { step: "t1", line: 1, distance: 300 }], ["move-step-point", { step: "t1", point: 1, to: { x: 4_000, y: 0 } }], ["set-level", { x: 100, y: 100, height: 400 }], ["delete-steps", { steps: ["t1"] }]] as const) {
    plan = after(plan, name, input);
    expect([plan.walls, plan.corners]).toEqual([rectangle.walls, rectangle.corners]);
    // Not even worked out again.
    expect(computed(plan)).toBe(rooms);
  }
});
