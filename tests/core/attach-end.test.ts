import { describe, expect, test } from "vitest";
import { type Call, type Plan, call, computed } from "../../src/core";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withWall, OneFloor } from "./build";

const run = (plan: Plan, ...commands: Call[]) => new OneFloor(plan).run({ commands, origin: { kind: "user" } });

function after(plan: Plan, ...commands: Call[]): Plan {
  const answer = run(plan, ...commands);
  if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
  return answer.plan;
}

/** A partition from the top wall that stops in the middle of the room. Its free end is "q-b". */
const hanging = withWall(rectangle, "q", [4_000, 0, TOP], [4_000, 5_000], { kind: "partition", thickness: 70 });
const attach = (to: { corner: string } | { wall: string; distance: number }, corner = "q-b") => call("attach-end", { corner, to });
const rooms = (plan: Plan) => computed(plan).rooms.length;

describe("attach-end", () => {
  test("along a wall, the end keeps its corner, and the room is divided", () => {
    expect(rooms(hanging)).toBe(1);
    const plan = after(hanging, attach({ wall: BOTTOM, distance: 6_000 }));
    expect(plan.corners.get("q-b")).toEqual({ id: "q-b", x: 4_000, y: 8_000, attachedTo: BOTTOM });
    expect(plan.walls.get(BOTTOM)).toBe(hanging.walls.get(BOTTOM));
    expect(rooms(plan)).toBe(2);
    // From now on it follows that wall.
    expect(after(plan, call("move-wall", { wall: BOTTOM, distance: -1_000 })).corners.get("q-b")).toMatchObject({ x: 4_000, y: 9_000 });
  });

  test("to a corner, the free one disappears, and the other end stays in place", () => {
    const answer = run(hanging, attach({ corner: "c3" }));
    if (answer.status !== "accepted") throw new Error("refused");
    expect(answer.results).toEqual([{ floor: "s1", created: [], removed: ["q-b"] }]);
    expect(answer.plan.walls.get("q")).toMatchObject({ start: "q-a", end: "c3" });
    expect(answer.plan.corners.get("q-a")).toBe(hanging.corners.get("q-a"));
    expect(rooms(answer.plan)).toBe(2);
  });

  test("the start of a wall can be the free end, and an open outline is closed", () => {
    const open = after(
      after(rectangle, call("start-plan", { shape: "blank" })),
      call("add-wall", { from: { x: 0, y: 0, newCorner: "a" }, to: { x: 4_000, y: 0, newCorner: "b" }, kind: "wall" }),
      call("add-wall", { from: { corner: "b" }, to: { x: 4_000, y: 3_000, newCorner: "c" }, kind: "wall" }),
      call("add-wall", { from: { x: 500, y: 500, newCorner: "d" }, to: { corner: "c" }, kind: "wall" }),
    );
    const plan = after(open, attach({ corner: "a" }, "d"));
    expect(plan.walls.get("w3")).toMatchObject({ start: "a", end: "c" });
    expect(rooms(plan)).toBe(1);
  });

  test("a locked wall can be joined, but its own free end can't move", () => {
    expect(run(withLock(hanging, BOTTOM), attach({ wall: BOTTOM, distance: 6_000 })).status).toBe("accepted");
    expect(run(withLock(hanging, "q"), attach({ corner: "c3" }))).toMatchObject({ refusal: { reason: "locked", wall: "q" } });
  });

  const branch = withWall(hanging, "r", [4_000, 2_000, "q"], [7_000, 2_000], { kind: "partition", thickness: 70 });
  test.each([
    ["its other end", hanging, attach({ corner: "q-a" }), { reason: "too-short" }],
    ["itself", hanging, attach({ corner: "q-b" }), { reason: "too-short" }],
    ["its own wall", hanging, attach({ wall: "q", distance: 1_000 }), { reason: "overlap" }],
    ["a corner along its own wall", branch, attach({ corner: "r-a" }), { reason: "overlap" }],
    ["a wall behind another one", partitionedAnd(), attach({ wall: RIGHT, distance: 3_000 }, "s-b"), { reason: "crossing" }],
    ["a place past the end", hanging, attach({ wall: BOTTOM, distance: 10_500 }), { reason: "past-the-end" }],
    ["the wall it starts from", hanging, attach({ wall: TOP, distance: 8_000 }), { reason: "overlap" }],
    ["an unknown corner", hanging, attach({ corner: "c9" }), { code: "unknown-element", id: "c9" }],
    ["an unknown wall", hanging, attach({ wall: "w9", distance: 10 }), { code: "unknown-element", id: "w9" }],
  ])("joining %s is refused", (_name, plan, command, refusal) => {
    expect(run(plan, command)).toMatchObject({ status: "refused", refusal });
  });

  test("only a free end can be joined", () => {
    expect(run(hanging, attach({ corner: "c3" }, "c9"))).toMatchObject({ refusal: { code: "unknown-element" } });
    expect(run(hanging, attach({ corner: "c3" }, "c1"))).toMatchObject({ refusal: { code: "invalid-input" } });
    expect(run(hanging, attach({ corner: "c3" }, "q-a"))).toMatchObject({ refusal: { code: "invalid-input" } });
  });
});

/** A wall from the left that stops before the partition. */
function partitionedAnd(): Plan {
  return withWall(partitioned(), "s", [0, 5_000, LEFT], [2_000, 5_000], { kind: "partition", thickness: 70 });
}
