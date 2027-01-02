import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Call, type Plan, call, computed } from "../../src/core";
import { keepNames } from "../../src/core/plan/names";
import { problemIn } from "../../src/core/plan/rules";
import { contains, surrounds } from "../../src/core/plan/vector";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withWall, without, OneFloor } from "./build";

const run = (plan: Plan, ...commands: Call[]) => new OneFloor(plan).run({ commands, origin: { kind: "user" } });

function after(plan: Plan, ...commands: Call[]): Plan {
  const answer = run(plan, ...commands);
  if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
  return answer.plan;
}

const along = (wall: string, distance: number) => ({ wall, distance });
/** From the top wall to the bottom one, which runs from right to left. */
const cutAt = (x: number) => call("add-wall", { from: along(TOP, x), to: along(BOTTOM, 10_000 - x), kind: "partition" });
const move = (wall: string, distance: number) => call("move-wall", { wall, distance });
const name = (x: number, y: number, text: string) => call("name-room", { x, y, name: text });
/** Name and area of each room, from left to right. */
const rooms = (plan: Plan) =>
  computed(plan)
    .rooms.map((room) => ({ x: room.labelAt.x, name: room.name, area: Number((room.area / 1e6).toFixed(1)) }))
    .sort((a, b) => a.x - b.x)
    .map((room) => [room.name, room.area]);

describe("add-wall", () => {
  test("a partition from top to bottom makes two rooms, and the outer walls stay whole", () => {
    const answer = run(rectangle, cutAt(4_000));
    if (answer.status !== "accepted") throw new Error("refused");
    expect(answer.results).toEqual([{ floor: "s1", created: ["c5", "c6", "w5"], removed: [] }]);
    const { plan } = answer;
    expect(plan.walls.size).toBe(5);
    for (const wall of [TOP, RIGHT, BOTTOM, LEFT]) expect(plan.walls.get(wall)).toBe(rectangle.walls.get(wall));
    expect(plan.walls.get("w5")).toMatchObject({ kind: "partition", thickness: 70, reference: "middle", locked: false });
    expect(plan.corners.get("c5")).toEqual({ id: "c5", x: 4_000, y: 0, attachedTo: TOP });
    expect(rooms(plan)).toEqual([[undefined, 31.7], [undefined, 47.7]]);
  });

  test("it stays attached, and gets longer or shorter, when its host moves", () => {
    const plan = after(rectangle, cutAt(4_000), move(TOP, 1_000));
    expect(plan.corners.get("c5")).toMatchObject({ x: 4_000, y: 1_000 });
    expect(rooms(plan)).toEqual([[undefined, 27.8], [undefined, 41.8]]);
  });

  test("ends may be corners, places along a wall, or new points, with chosen ids", () => {
    const plan = after(
      rectangle,
      call("add-wall", { from: along(LEFT, 4_000), to: { x: 5_000, y: 4_000, newCorner: "turn" }, kind: "partition", newWall: "first" }),
      call("add-wall", { from: { corner: "turn" }, to: along(TOP, 5_000), kind: "partition", thickness: 100 }),
    );
    expect(plan.walls.get("first")).toMatchObject({ end: "turn" });
    expect(plan.walls.get("w5")).toMatchObject({ start: "turn", thickness: 100 });
    expect(computed(plan).rooms).toHaveLength(2);
    expect(after(rectangle, call("add-wall", { from: { corner: "c1" }, to: { corner: "c3" }, kind: "wall" })).walls.get("w5")?.thickness).toBe(300);
  });

  test("a wall may be attached to a locked one", () => {
    expect(run(withLock(rectangle, TOP), cutAt(4_000)).status).toBe("accepted");
  });

  const free = (x: number, y: number) => ({ x, y });
  const add = (from: Parameters<typeof call<"add-wall">>[1]["from"], to: typeof from, more = {}) =>
    call("add-wall", { from, to, kind: "partition", ...more });
  test.each([
    ["shorter than 8 cm", add(free(4_000, 4_000), free(4_079, 4_000)), { reason: "too-short" }],
    ["from a corner to itself", add({ corner: "c1" }, { corner: "c1" }), { reason: "too-short" }],
    ["across another wall", add(free(4_000, 4_000), free(4_000, -4_000)), { reason: "crossing" }],
    ["on top of another wall", add({ corner: "c1" }, { corner: "c2" }), { reason: "overlap" }],
    ["along its own host", add(along(TOP, 1_000), along(TOP, 4_000)), { reason: "overlap" }],
    ["past the end of its host", add(along(TOP, 10_500), free(5_000, 4_000)), { reason: "past-the-end" }],
    ["from an unknown corner", add({ corner: "c9" }, free(0, 0)), { code: "unknown-element", id: "c9" }],
    ["on an unknown wall", add(along("w9", 100), free(0, 0)), { code: "unknown-element", id: "w9" }],
    ["with a wall id in use", add(free(1_000, 1_000), free(3_000, 1_000), { newWall: TOP }), { code: "invalid-input" }],
    ["with a corner id in use", add({ x: 1_000, y: 1_000, newCorner: "c1" }, free(3_000, 1_000)), { code: "invalid-input" }],
    ["thinner than 1 cm", add(free(1_000, 1_000), free(3_000, 1_000), { thickness: 9 }), { code: "invalid-input" }],
  ])("%s is refused", (_name, command, refusal) => {
    expect(run(rectangle, command)).toMatchObject({ status: "refused", refusal });
  });
});

describe("name-room", () => {
  test("names the room around a point, and an empty name restores the default", () => {
    const plan = after(partitioned(), name(100, 100, "  Kitchen "), name(9_000, 7_000, "Living room"));
    expect(rooms(plan)).toEqual([["Kitchen", 31.7], ["Living room", 47.7]]);
    expect(rooms(after(plan, name(5_000, 5_000, "Salon")))).toEqual([["Kitchen", 31.7], ["Salon", 47.7]]);
    expect(rooms(after(plan, name(100, 100, " ")))).toEqual([[undefined, 31.7], ["Living room", 47.7]]);
  });

  test("the same name again changes nothing", () => {
    const session = new OneFloor(after(rectangle, name(100, 100, "Studio")));
    session.run({ commands: [name(200, 200, "Studio")], origin: { kind: "user" } });
    expect(session.history.done).toEqual([]);
  });

  test("a point outside, or a name that is too long, is refused", () => {
    expect(run(rectangle, name(-100, 100, "Garden"))).toMatchObject({ refusal: { code: "unknown-element" } });
    expect(run(rectangle, name(100, 100, "x".repeat(61)))).toMatchObject({ refusal: { code: "invalid-input" } });
    expect(run(rectangle, name(100, 100, "x".repeat(60))).status).toBe("accepted");
  });
});

describe("a name stays with its room", () => {
  const home = after(partitioned(4_000), name(100, 100, "Kitchen"), name(9_000, 100, "Living room"));

  test("after a move so large that the name's point ends up next door", () => {
    // The partition runs down, so its right is on the left of the plan.
    expect(rooms(after(home, move("p", -5_000)))).toEqual([["Kitchen", 71.7], ["Living room", 7.7]]);
    expect(rooms(after(home, move("p", 3_500)))).toEqual([["Kitchen", 3.7], ["Living room", 75.7]]);
  });

  test("also when only one of them has a name", () => {
    const plan = after(partitioned(4_000), name(9_000, 100, "Living room"));
    expect(rooms(after(plan, move("p", -5_000)))).toEqual([[undefined, 71.7], ["Living room", 7.7]]);
    expect(rooms(after(plan, move("p", 3_500)))).toEqual([[undefined, 3.7], ["Living room", 75.7]]);
  });

  test("when a new partition divides it, one part keeps the name", () => {
    expect(rooms(after(home, cutAt(6_000)))).toEqual([["Kitchen", 31.7], [undefined, 15.4], ["Living room", 31.7]]);
  });

  test("when two rooms become one, one name stays", () => {
    const merged = keepNames(home, without(home, "p"));
    expect(merged.rooms).toHaveLength(1);
    const half = after(partitioned(4_000), name(100, 100, "Kitchen"));
    expect(keepNames(half, without(half, "p")).rooms.map((room) => room.name)).toEqual(["Kitchen"]);
  });

  test("when it opens, the name is kept out of sight, and doesn't go next door", () => {
    const kitchen = after(partitioned(4_000), name(100, 100, "Kitchen"));
    const opened = keepNames(kitchen, without(kitchen, LEFT));
    expect(rooms(opened)).toEqual([[undefined, 47.7]]);
    expect(opened.rooms.map((room) => room.name)).toEqual(["Kitchen"]);
    const closed = after(opened, call("add-wall", { from: { corner: "c4" }, to: { corner: "c1" }, kind: "wall" }));
    expect(rooms(closed).map(([text]) => text)).toEqual(["Kitchen", undefined]);
  });

  test("when a wall of it is split and moved", () => {
    const plan = after(home, call("split-wall", { wall: LEFT, distance: 4_000 }), move(LEFT, -1_000));
    expect(rooms(plan).map(([text]) => text)).toEqual(["Kitchen", "Living room"]);
  });

  test("but not when the whole plan is replaced", () => {
    expect(after(home, call("start-plan", { shape: "rectangle" })).rooms).toEqual([]);
  });

  test("when two rooms along one long wall trade sizes in a single move", () => {
    const plan = after(
      rectangle,
      call("add-wall", { from: along(LEFT, 1_000), to: along(RIGHT, 7_000), kind: "partition", newWall: "q" }),
      name(100, 100, "Upstairs"),
      name(100, 7_900, "Downstairs"),
    );
    const areas = (home: Plan) => computed(home).rooms.map((room) => [room.name, room.faces.some((face) => face.wall === TOP)]);
    const moved = after(plan, move("q", -6_500));
    expect(areas(moved)).toHaveLength(2);
    expect(areas(moved)).toEqual(expect.arrayContaining([["Upstairs", true], ["Downstairs", false]]));
  });

  test("through any moves, in any order", async () => {
    const three = after(
      withWall(partitioned(4_000), "q", [4_000, 4_000, "p"], [10_000, 4_000, RIGHT], { kind: "partition", thickness: 70 }),
      name(100, 100, "Kitchen"),
      name(9_000, 100, "Living room"),
      name(9_000, 7_000, "Bedroom"),
    );
    /** Each room by a wall face that only it has. */
    const named = (plan: Plan) =>
      computed(plan).rooms.map((room) => {
        const own = room.faces.some((face) => face.wall === LEFT) ? "left" : room.faces.some((face) => face.wall === TOP) ? "top" : "bottom";
        return `${own} ${room.name}`;
      }).sort();
    const expected = named(three);
    let moved = 0;
    await fc.assert(
      fc.property(
        fc.array(fc.record({ wall: fc.constantFrom(TOP, RIGHT, BOTTOM, LEFT, "p", "q"), distance: fc.integer({ min: -6_000, max: 6_000 }) }), { maxLength: 15 }),
        (moves) => {
          const session = new OneFloor(three);
          for (const { wall, distance } of moves) {
            const answer = session.run({ commands: [move(wall, distance)], origin: { kind: "user" } });
            if (answer.status === "accepted") moved += 1;
            expect(named(session.plan)).toEqual(expected);
          }
        },
      ),
      { numRuns: 500 },
    );
    expect(moved).toBeGreaterThan(300);
  });
});

describe("walls that meet at very sharp angles", () => {
  /** Four walls that meet at very sharp angles. The thin space between two of them is turned inside out, over its neighbour. */
  const sharp = (() => {
    type Place = readonly [x: number, y: number];
    const on = ([x, y]: Place, [toX, toY]: Place, part: number): Place => [x + (toX - x) * part, y + (toY - y) * part];
    const [low, tip, top]: Place[] = [[6_478, 4_315], [8_947, 9_834], [8_895, 1_532]];
    if (!low || !tip || !top) throw new Error("Three places.");
    const foot = on(low, tip, 0.12);
    const long = withWall({ ...rectangle, corners: new Map(), walls: new Map() }, "a", low, tip, { reference: "right" });
    const across = withWall(long, "b", top, [...foot, "a"]);
    const first = withWall(across, "c", "a-b", [...on(foot, top, 0.2274), "b"]);
    return withWall(first, "d", [...on(foot, top, 0.57), "b"], "a-b", { kind: "partition", thickness: 70 });
  })();

  /** Two places in the tip, where the sides of both outlines have crossed. */
  const tip = [{ x: 8_760, y: 8_700 }, { x: 9_050, y: 9_750 }] as const;
  const holding = (plan: Plan) => computed(plan).rooms.map(({ outline }) => plan.rooms.filter((named) => surrounds(outline, named)).length);

  test("the thin space is possible, and lies over the room next door", () => {
    expect(problemIn(sharp)).toBeUndefined();
    expect(computed(sharp).rooms.map(({ area }) => area > 0)).toEqual([false, true]);
    for (const { outline } of computed(sharp).rooms) expect(tip.every((place) => contains(outline, place))).toBe(true);
  });

  test("names in the tip belong to no room, so no room has two", () => {
    const names = [{ name: "Pantry", ...tip[0] }, { name: "Cellar", ...tip[1] }];
    const plan = keepNames({ ...without(sharp, "d"), rooms: names }, { ...sharp, rooms: names });
    expect(plan.rooms).toHaveLength(2);
    expect(holding(plan)).toEqual([0, 0]);
    expect(computed(plan).rooms.map((room) => room.name)).toEqual([undefined, undefined]);
  });

  test("the real room gets its name at its label, and only that room", () => {
    const { labelAt } = computed(sharp).rooms.find((room) => room.area > 0) ?? { labelAt: { x: 0, y: 0 } };
    const plan = after(sharp, name(labelAt.x, labelAt.y, "Pantry"));
    expect(computed(plan).rooms.map((room) => room.name)).toEqual([undefined, "Pantry"]);
    const renamed = after(plan, name(labelAt.x, labelAt.y, "Cellar"));
    expect(renamed.rooms).toHaveLength(1);
    expect(computed(renamed).rooms.map((room) => room.name)).toEqual([undefined, "Cellar"]);
  });
});
