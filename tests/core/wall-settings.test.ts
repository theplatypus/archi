import { describe, expect, test } from "vitest";
import { type Call, type Plan, call, computed } from "../../src/core";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withWall, OneFloor } from "./build";

const run = (plan: Plan, ...commands: Call[]) => new OneFloor(plan).run({ commands, origin: { kind: "user" } });

function after(plan: Plan, ...commands: Call[]): Plan {
  const answer = run(plan, ...commands);
  if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
  return answer.plan;
}

const thickness = (wall: string, value: number) => call("set-thickness", { wall, thickness: value });
const lock = (...walls: string[]) => call("set-locked", { walls, locked: true });
const unlock = (...walls: string[]) => call("set-locked", { walls, locked: false });
const remove = (...walls: string[]) => call("delete-walls", { walls });

const inside = (plan: Plan) => computed(plan).rooms.map((room) => room.faces.map((face) => Math.round(face.length)));
const outside = (plan: Plan) => computed(plan).outside.flat().map((face) => Math.round(face.length)).sort((a, b) => a - b);
const areas = (plan: Plan) => computed(plan).rooms.map((room) => Number((room.area / 1e6).toFixed(1))).sort((a, b) => a - b);

describe("set-thickness", () => {
  test("the inside of an outline wall stays in place, and the outside sizes shrink", () => {
    const plan = after(rectangle, thickness(LEFT, 200));
    expect(inside(plan)).toEqual(inside(rectangle));
    expect(outside(rectangle)).toEqual([8_600, 8_600, 10_600, 10_600]);
    expect(outside(plan)).toEqual([8_600, 8_600, 10_500, 10_500]);
    expect(plan.corners).toEqual(rectangle.corners);
  });

  test("the middle of a partition stays in place, so both rooms change", () => {
    const plan = after(partitioned(4_000), thickness("p", 270));
    expect(plan.corners).toEqual(partitioned(4_000).corners);
    expect(areas(plan)).toEqual([30.9, 46.9]);
  });

  test("it goes from 1 to 200 cm, as far as there is space", () => {
    expect(after(rectangle, thickness(TOP, 10)).walls.get(TOP)?.thickness).toBe(10);
    expect(after(rectangle, thickness(TOP, 2_000)).walls.get(TOP)?.thickness).toBe(2_000);
    expect(run(rectangle, thickness(TOP, 9))).toMatchObject({ refusal: { code: "invalid-input" } });
    expect(run(rectangle, thickness(TOP, 2_001))).toMatchObject({ refusal: { code: "invalid-input" } });
    expect(run(rectangle, thickness("w9", 100))).toMatchObject({ refusal: { code: "unknown-element" } });
    // The room on the left of the partition would disappear.
    expect(run(partitioned(400), thickness("p", 1_200))).toMatchObject({ refusal: { code: "impossible" } });
  });

  test("the same thickness again is no step to undo", () => {
    const session = new OneFloor(rectangle);
    session.run({ commands: [thickness(TOP, 300)], origin: { kind: "user" } });
    expect(session.history.done).toEqual([]);
  });
});

describe("set-locked", () => {
  test("locks and unlocks the walls it is given, and changes nothing else", () => {
    const plan = after(rectangle, lock(TOP, LEFT));
    expect([...plan.walls.values()].filter((wall) => wall.locked).map((wall) => wall.id)).toEqual([TOP, LEFT]);
    expect(computed(plan).totalArea).toBe(computed(rectangle).totalArea);
    expect(after(plan, unlock(TOP, LEFT)).walls).toEqual(rectangle.walls);
    expect(run(rectangle, lock(TOP, "w9"))).toMatchObject({ refusal: { code: "unknown-element", id: "w9" } });
    expect(run(rectangle, lock())).toMatchObject({ refusal: { code: "invalid-input" } });
  });

  const locked = withLock(rectangle, TOP);
  const hanging = withLock(withWall(rectangle, "q", [4_000, 0, TOP], [4_000, 5_000]), "q");
  const top = { wall: TOP, side: "right", from: "c1", to: "c2" } as const;
  test.each([
    ["moving it", locked, call("move-wall", { wall: TOP, distance: 100 })],
    ["moving a neighbour", locked, call("move-wall", { wall: LEFT, distance: 100 })],
    ["moving its corner", locked, call("move-corner", { corner: "c1", x: 100, y: 0 })],
    ["changing its length", locked, call("set-size", { ...top, length: 9_000, moves: "to", keepAngles: true })],
    ["splitting it", locked, call("split-wall", { wall: TOP, distance: 5_000 })],
    ["changing its thickness", locked, thickness(TOP, 200)],
    ["deleting it", locked, remove(TOP)],
    ["deleting it with others", locked, remove(LEFT, TOP)],
    ["moving the wall it is attached to", hanging, call("move-wall", { wall: TOP, distance: 100 })],
    ["joining its free end", hanging, call("attach-end", { corner: "q-b", to: { wall: BOTTOM, distance: 6_000 } })],
  ])("%s is refused, and names the lock", (_name, plan, command) => {
    const wall = plan === locked ? TOP : "q";
    expect(run(plan, command)).toMatchObject({ status: "refused", refusal: { reason: "locked", wall } });
  });

  test("what doesn't touch it still works, and walls slide along it", () => {
    const plan = after(partitioned(4_000), lock(TOP, BOTTOM, LEFT, RIGHT));
    const moved = after(plan, call("move-wall", { wall: "p", distance: -1_000 }));
    expect(moved.corners.get("p-a")).toMatchObject({ x: 5_000, y: 0 });
    for (const wall of [TOP, BOTTOM, LEFT, RIGHT]) expect(moved.walls.get(wall)).toBe(plan.walls.get(wall));
    expect(after(plan, remove("p")).walls.size).toBe(4);
    expect(after(locked, call("move-wall", { wall: BOTTOM, distance: -500 })).walls.get(TOP)).toBe(locked.walls.get(TOP));
  });

  test("moving part of a wall in line with it is possible, and the connecting wall isn't locked", () => {
    const halves = after(rectangle, call("split-wall", { wall: TOP, distance: 4_000 }), lock(TOP));
    const plan = after(halves, call("move-wall", { wall: "w5", distance: 1_000 }));
    expect([...plan.walls.values()].filter((wall) => wall.locked).map((wall) => wall.id)).toEqual([TOP]);
    expect(plan.walls.size).toBe(6);
  });
});

describe("delete-walls", () => {
  test("a partition disappears, the rooms become one, and one undo brings it back", () => {
    const plan = partitioned(4_000);
    const session = new OneFloor(plan);
    const answer = session.run({ commands: [remove("p")], origin: { kind: "user" } });
    expect(answer).toMatchObject({ results: [{ created: [], removed: ["p-a", "p-b", "p"] }] });
    expect(areas(session.plan)).toEqual([80]);
    expect(session.plan).toEqual(rectangle);
    session.undo();
    expect(session.plan).toBe(plan);
  });

  test("one of two names stays when rooms become one", () => {
    const named = after(
      partitioned(4_000),
      call("name-room", { x: 100, y: 100, name: "Kitchen" }),
      call("name-room", { x: 9_000, y: 100, name: "Living room" }),
    );
    const { rooms } = computed(after(named, remove("p")));
    expect(rooms).toHaveLength(1);
    expect(["Kitchen", "Living room"]).toContain(rooms[0]?.name);
  });

  test("without an outer wall the room is open, and its name returns when it is closed", () => {
    const named = after(rectangle, call("name-room", { x: 100, y: 100, name: "Studio" }));
    const open = after(named, remove(TOP));
    expect(computed(open).rooms).toEqual([]);
    expect(open.corners.size).toBe(4);
    const closed = after(open, call("add-wall", { from: { corner: "c1" }, to: { corner: "c2" }, kind: "wall" }));
    expect(computed(closed).rooms.map((room) => room.name)).toEqual(["Studio"]);
  });

  test("a wall attached along it stays where it is, with a free end that can be joined again", () => {
    const plan = after(partitioned(4_000), remove(TOP));
    expect(plan.corners.get("p-a")).toEqual({ id: "p-a", x: 4_000, y: 0 });
    expect(plan.corners.get("p-b")).toMatchObject({ attachedTo: BOTTOM });
    expect(computed(after(plan, call("attach-end", { corner: "p-a", to: { corner: "c1" } }))).rooms).toHaveLength(1);
  });

  test("several at once, up to the whole plan", () => {
    const plan = after(partitioned(4_000), remove(TOP, LEFT, TOP));
    expect([...plan.corners.keys()]).toEqual(["c2", "c3", "c4", "p-a", "p-b"]);
    expect(after(partitioned(4_000), remove(TOP, LEFT, RIGHT, BOTTOM, "p"))).toEqual({ corners: new Map(), walls: new Map(), openings: new Map(), pieces: new Map(), rooms: [], steps: new Map(), levels: [] });
    expect(run(rectangle, remove("w9"))).toMatchObject({ refusal: { code: "unknown-element" } });
    expect(run(rectangle, remove())).toMatchObject({ refusal: { code: "invalid-input" } });
  });
});
