import { describe, expect, test } from "vitest";
import { type Call, type Plan, call, computed } from "../../src/core";
import { problemIn } from "../../src/core/plan/rules";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLock, OneFloor } from "./build";

const run = (plan: Plan, ...commands: Call[]) => new OneFloor(plan).run({ commands, origin: { kind: "user" } });

function after(plan: Plan, ...commands: Call[]): Plan {
  const answer = run(plan, ...commands);
  if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
  return answer.plan;
}

const split = (wall: string, distance: number) => call("split-wall", { wall, distance });
const move = (wall: string, distance: number) => call("move-wall", { wall, distance });
const area = (plan: Plan) => computed(plan).totalArea / 1e6;
const at = (plan: Plan, id: string | undefined) => {
  const { x, y } = plan.corners.get(id ?? "") ?? { x: Number.NaN, y: Number.NaN };
  return [x, y];
};
/** Inside sizes of the only room, in order around it, starting with the top left wall. */
const around = (plan: Plan) => computed(plan).rooms[0]?.faces.map((face) => Math.round(face.length));

describe("split-wall", () => {
  test("gives two unlocked walls in line, and says what it created", () => {
    const answer = run(rectangle, split(TOP, 4_000));
    if (answer.status !== "accepted") throw new Error("refused");
    expect(answer.results).toEqual([{ floor: "s1", created: ["c5", "w5"], removed: [] }]);
    expect(answer.plan.walls.get(TOP)).toMatchObject({ start: "c1", end: "c5", locked: false, thickness: 300 });
    expect(answer.plan.walls.get("w5")).toMatchObject({ start: "c5", end: "c2", locked: false, reference: "right" });
    expect(at(answer.plan, "c5")).toEqual([4_000, 0]);
    expect(area(answer.plan)).toBe(80);
    expect(around(answer.plan)).toEqual([4_000, 6_000, 8_000, 10_000, 8_000]);
  });

  test("a partition stays on the half where it stands", () => {
    expect(after(partitioned(4_000), split(TOP, 6_000)).corners.get("p-a")?.attachedTo).toBe(TOP);
    expect(after(partitioned(4_000), split(TOP, 2_000)).corners.get("p-a")?.attachedTo).toBe("w5");
    // The bottom wall runs from right to left.
    expect(after(partitioned(4_000), split(BOTTOM, 5_000)).corners.get("p-b")?.attachedTo).toBe("w5");
  });

  test("chosen ids can be used by the next command of the same transaction", () => {
    const plan = after(
      rectangle,
      call("split-wall", { wall: TOP, distance: 4_000, newWall: "extension", newCorner: "cut" }),
      move("extension", -1_000),
    );
    expect(plan.walls.get("extension")?.end).toBe("c2");
    expect(area(plan)).toBeCloseTo(86, 6);
  });

  test.each([
    ["too close to an end", split(TOP, 79), rectangle, { reason: "too-short" }],
    ["a millimetre from the start", split(TOP, 1), rectangle, { reason: "too-short" }],
    ["a millimetre from the end", split(TOP, 9_999), rectangle, { reason: "too-short" }],
    ["past its end", split(TOP, 10_100), rectangle, { code: "impossible" }],
    ["on a partition", split(TOP, 4_000), partitioned(4_000), { code: "impossible" }],
    ["a locked wall", split(TOP, 4_000), withLock(rectangle, TOP), { reason: "locked", wall: TOP }],
    ["an unknown wall", split("nope", 4_000), rectangle, { code: "unknown-element" }],
    ["an id in use", call("split-wall", { wall: TOP, distance: 4_000, newWall: RIGHT }), rectangle, { code: "invalid-input" }],
  ])("%s is refused", (_name, command, plan, refusal) => {
    expect(run(plan, command)).toMatchObject({ status: "refused", refusal });
  });
});

describe("moving one half", () => {
  const halves = after(rectangle, split(TOP, 4_000));

  test("a connecting wall appears, the other half stays, and the room stays closed", () => {
    const plan = after(halves, move("w5", 3_000));
    expect(plan.walls.size).toBe(6);
    expect(plan.walls.get("w6")).toMatchObject({ start: "c5", end: "c6", locked: false, thickness: 300 });
    expect([at(plan, "c1"), at(plan, "c5"), at(plan, "c6"), at(plan, "c2")]).toEqual([[0, 0], [4_000, 0], [4_000, 3_000], [10_000, 3_000]]);
    expect(area(plan)).toBeCloseTo(62, 6);
    expect(around(plan)).toEqual([4_000, 3_000, 6_000, 5_000, 10_000, 8_000]);
  });

  test("it works for either half, and outwards", () => {
    expect(area(after(halves, move(TOP, 3_000)))).toBeCloseTo(68, 6);
    expect(area(after(halves, move(TOP, -3_000)))).toBeCloseTo(92, 6);
  });

  test("back in line, the connecting wall disappears", () => {
    const recess = after(halves, move("w5", 3_000));
    const back = after(recess, move("w5", -3_000));
    expect(back.walls.size).toBe(5);
    expect(around(back)).toEqual(around(halves));
    // From the other side too.
    expect(after(recess, move(TOP, 3_000)).walls.size).toBe(5);
  });

  test("a middle part gets two connecting walls", () => {
    const plan = after(rectangle, split(TOP, 3_000), split("w5", 4_000), move("w5", 1_500));
    expect(plan.walls.size).toBe(8);
    expect(area(plan)).toBeCloseTo(74, 6);
    expect(after(plan, move("w5", -1_500)).walls.size).toBe(6);
  });

  test("a partition follows the half it is on", () => {
    const plan = after(partitioned(7_000), split(TOP, 4_000), move("w5", 1_000));
    expect(at(plan, "p-a")).toEqual([7_000, 1_000]);
    expect(problemIn(plan)).toBeUndefined();
    expect(computed(plan).rooms).toHaveLength(2);
  });

  test("recesses from 8 to 300 cm are possible both ways, thick walls included", () => {
    for (let depth = 80; depth <= 3_000; depth += 20) {
      for (const way of [1, -1]) expect(run(halves, move("w5", depth * way)).status).toBe("accepted");
    }
    expect(run(halves, move("w5", 70))).toMatchObject({ refusal: { reason: "too-short" } });
  });

  test("a wall that is only nearly in line gets a connecting wall too, and loses it again", () => {
    const bent = after(halves, call("move-corner", { corner: "c5", x: 4_000, y: 200 }));
    const plan = after(bent, move(TOP, -1_000));
    expect(plan.walls.size).toBe(6);
    expect(after(plan, move(TOP, 1_000)).walls.size).toBe(5);
  });

  test("the connecting wall can be moved, which makes one half longer and the other shorter", () => {
    const plan = after(halves, move("w5", 3_000), move("w6", -1_000));
    expect(around(plan)).toEqual([5_000, 3_000, 5_000, 5_000, 10_000, 8_000]);
  });
});

test("typing the size of a half moves the cut", () => {
  const halves = after(rectangle, split(TOP, 4_000));
  const [face] = computed(halves).rooms[0]?.faces ?? [];
  if (!face) throw new Error("No face.");
  const { wall, side, from, to } = face;
  const plan = after(halves, call("set-size", { wall, side, from, to, length: 2_500, moves: "to", keepAngles: true }));
  expect(around(plan)).toEqual([2_500, 7_500, 8_000, 10_000, 8_000]);
  expect(at(plan, plan.walls.get(LEFT)?.end)).toEqual([0, 0]);
});
