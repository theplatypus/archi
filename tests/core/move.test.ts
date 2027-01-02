import { describe, expect, test } from "vitest";
import { type Call, type Plan, angleAt, call, computed } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withWall, OneFloor } from "./build";

const run = (plan: Plan, ...commands: Call[]) => new OneFloor(plan).run({ commands, origin: { kind: "user" } });

function after(plan: Plan, ...commands: Call[]): Plan {
  const answer = run(plan, ...commands);
  if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
  return answer.plan;
}

function reason(plan: Plan, command: Call) {
  const answer = run(plan, command);
  return answer.status === "refused" && answer.refusal.code === "impossible" ? answer.refusal.reason : answer.status;
}

const wall = (id: string, distance: number) => call("move-wall", { wall: id, distance });
const corner = (id: string, x: number, y: number) => call("move-corner", { corner: id, x, y });
const at = (plan: Plan, id: string) => {
  const { x, y } = plan.corners.get(id) ?? { x: Number.NaN, y: Number.NaN };
  return [Math.round(x * 1e3) / 1e3, Math.round(y * 1e3) / 1e3];
};
const insideSize = (plan: Plan, id: string) =>
  computed(plan).rooms.flatMap((room) => room.faces).find((face) => face.wall === id)?.length;

describe("move-wall", () => {
  test("the left wall moved 100 cm to the right leaves 900 cm inside", () => {
    const plan = after(rectangle, wall(LEFT, 1_000));
    expect([insideSize(plan, TOP), insideSize(plan, LEFT)]).toEqual([9_000, 8_000]);
  });

  test("slanted neighbours keep their direction", () => {
    const slanted = after(rectangle, corner("c1", 2_000, 0));
    const plan = after(slanted, wall(TOP, 800));
    expect(at(plan, "c1")).toEqual([1_800, 800]);
    expect(at(plan, "c2")).toEqual([10_000, 800]);
  });

  test("a step in the outline disappears when its two walls are in line again", () => {
    const plan = after(startingPlan("l-shape"), wall("w3", -5_000));
    expect(plan.walls.has("w4")).toBe(false);
    expect(computed(plan).totalArea / 1e6).toBeCloseTo(90, 6);
  });

  test("a wall with a free end never disappears", () => {
    const stub = withWall(rectangle, "stub", [4_000, 0, TOP], [4_000, 3_000], { thickness: 100 });
    expect(reason(stub, wall(TOP, 3_000))).toBe("too-short");
  });
});

describe("move-corner", () => {
  test("only its own two walls change, and their other ends stay", () => {
    const plan = after(rectangle, corner("c1", -1_500, -700));
    expect(at(plan, "c1")).toEqual([-1_500, -700]);
    expect([at(plan, "c2"), at(plan, "c3"), at(plan, "c4")]).toEqual([[10_000, 0], [10_000, 8_000], [0, 8_000]]);
    expect([insideSize(plan, RIGHT), insideSize(plan, "w3")]).toEqual([8_000, 10_000]);
  });

  test("an attached corner slides along its wall", () => {
    const plan = after(partitioned(), corner("p-a", 6_000, 900));
    expect(plan.corners.get("p-a")).toMatchObject({ x: 6_000, y: 0, attachedTo: TOP });
    expect(at(plan, "p-b")).toEqual([4_000, 8_000]);
  });

  test("a partition follows the wall that turns, in its own direction", () => {
    const plan = after(partitioned(5_000), corner("c1", 0, -1_000));
    expect(at(plan, "p-a")).toEqual([5_000, -500]);
  });

  test.each([
    ["exactly on the next corner", corner("c1", 10_000, 0), rectangle, "too-short"],
    ["close to the next corner", corner("c1", 9_950, 0), rectangle, "too-short"],
    ["outside the opposite wall", corner("c1", 12_000, 4_000), rectangle, "crossing"],
    ["with a locked wall", corner("c1", 100, 100), withLock(rectangle, TOP), "locked"],
    ["past the end of its wall", corner("p-a", 11_000, 0), partitioned(), "past-the-end"],
  ])("%s is refused", (_name, command, plan, expected) => {
    expect(reason(plan, command)).toBe(expected);
  });

  test("an unknown corner is refused", () => {
    expect(run(rectangle, corner("nope", 0, 0))).toMatchObject({ refusal: { code: "unknown-element", id: "nope" } });
  });
});

describe("angle at a corner", () => {
  const degrees = (plan: Plan, id: string) => Math.round(((angleAt(plan, id)?.sweep ?? Number.NaN) * 180) / Math.PI);

  test("it is the one between the two walls, whichever way they point", () => {
    expect(["c1", "c2", "c3", "c4"].map((id) => degrees(rectangle, id))).toEqual([90, 90, 90, 90]);
    expect(degrees(after(rectangle, corner("c1", 8_000, 0)), "c1")).toBe(135);
  });

  test("there is none at the end of a partition", () => {
    expect(angleAt(partitioned(), "p-a")).toBeUndefined();
  });
});
