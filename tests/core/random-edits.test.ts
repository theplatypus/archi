// Whatever is asked, in any order, the plan stays possible. Each new command joins `anyCall`.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { type Call, type Plan, Session, call, computed, distance as distanceBetween, endsOf, isFree, readProject, samePlan, writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { contains } from "../../src/core/plan/vector";
import { problemIn } from "../../src/core/plan/rules";
import { LEFT, partitioned, withWall } from "./build";

const plans: Plan[] = [
  startingPlan("rectangle"),
  startingPlan("l-shape"),
  partitioned(),
  withWall(partitioned(), "q", [0, 3_000, LEFT], [4_000, 3_000, "p"], { kind: "partition", thickness: 70 }),
  // With free ends, inside a room and on their own.
  withWall(withWall(partitioned(), "q", [0, 3_000, LEFT], [2_000, 3_000]), "r", [6_000, 2_000], [8_000, 5_000], { kind: "partition", thickness: 70 }),
  withWall(withWall(withWall(startingPlan("blank"), "q", [0, 0], [4_000, 0]), "r", "q-b", [4_000, 3_000]), "s", "r-b", [500, 3_000]),
];

const reopened = (plan: Plan) => {
  const reading = readProject(writeProject(plan));
  return "plan" in reading && samePlan(reading.plan, plan);
};

/** Locked walls are the same ones as before, in the same place and with the same thickness. */
function expectSameLocks(before: Plan, after: Plan) {
  const lockedIn = (plan: Plan) => [...plan.walls.values()].filter((wall) => wall.locked);
  const known = lockedIn(before);
  expect(lockedIn(after)).toEqual(known.map((wall) => after.walls.get(wall.id)));
  for (const wall of known) {
    const now = after.walls.get(wall.id) ?? wall;
    expect(now.thickness).toBe(wall.thickness);
    for (const [i, corner] of endsOf(before, wall).entries()) {
      expect(distanceBetween(corner, endsOf(after, now)[i] ?? corner)).toBeLessThan(0.01);
    }
  }
}

type Action = "undo" | "redo" | ((plan: Plan) => Call);

const anyDistance = fc.oneof(fc.integer({ min: -1_500, max: 1_500 }), fc.double({ min: -15_000, max: 15_000, noNaN: true }));
const moveAny = fc
  .record({ pick: fc.nat(), distance: anyDistance })
  .map(({ pick, distance }) => (plan: Plan) => {
    const walls = [...plan.walls.keys()];
    return call("move-wall", { wall: walls[pick % walls.length] ?? "none", distance });
  });
const moveAnyCorner = fc
  .record({ pick: fc.nat(), onto: fc.option(fc.nat(), { freq: 4 }), x: anyDistance, y: anyDistance })
  .map(({ pick, onto, x, y }) => (plan: Plan) => {
    const corners = [...plan.corners.values()];
    const corner = corners[pick % corners.length];
    if (!corner) return call("move-corner", { corner: "none", x, y });
    // Exactly on another corner now and then, which snapping makes likely.
    const from = onto === null ? corner : (corners[onto % corners.length] ?? corner);
    const by = onto === null ? { x, y } : { x: 0, y: 0 };
    return call("move-corner", { corner: corner.id, x: from.x + by.x, y: from.y + by.y });
  });
const sizeAny = fc
  .record({
    pick: fc.nat(),
    length: fc.oneof(fc.integer({ min: 1, max: 15_000 }), fc.constant(8_000)),
    moves: fc.constantFrom("from" as const, "to" as const, "both" as const),
    keepAngles: fc.boolean(),
  })
  .map(({ pick, ...rest }) => (plan: Plan) => {
    const { rooms, outside } = computed(plan);
    const faces = [...rooms.map((room) => room.faces), ...outside].flat();
    const { wall, side, from, to } = faces[pick % faces.length] ?? { wall: "none", side: "left", from: "none", to: "none" };
    return call("set-size", { wall, side, from, to, ...rest });
  });
const splitAny = fc
  .record({ pick: fc.nat(), part: fc.double({ min: 0, max: 1, noNaN: true }) })
  .map(({ pick, part }) => (plan: Plan) => {
    const walls = [...plan.walls.values()];
    const wall = walls[pick % walls.length];
    const distance = wall ? Math.max(1, Math.round(distanceBetween(...endsOf(plan, wall)) * part)) : 1;
    return call("split-wall", { wall: wall?.id ?? "none", distance });
  });
const addAny = fc
  .record({
    ends: fc.tuple(...[0, 1].map(() => fc.record({ how: fc.nat({ max: 2 }), pick: fc.nat(), x: fc.integer({ min: 0, max: 100 }), y: fc.integer({ min: 0, max: 100 }) }))),
    kind: fc.constantFrom("wall" as const, "partition" as const),
  })
  .map(({ ends, kind }) => (plan: Plan) => {
    const [from, to] = ends.map(({ how, pick, x, y }) => {
      const wall = [...plan.walls.values()][pick % plan.walls.size];
      const corner = [...plan.corners.keys()][pick % plan.corners.size];
      if (how === 0 && corner !== undefined) return { corner };
      if (how === 1 && wall) return { wall: wall.id, distance: Math.max(1, (distanceBetween(...endsOf(plan, wall)) * x) / 100) };
      return { x: x * 100, y: y * 80 };
    });
    if (!from || !to) throw new Error("Two ends are missing.");
    return call("add-wall", { from, to, kind });
  });
const attachAny = fc
  // Without bias, because the smallest numbers mostly mean the first wall and its very end, which are refused.
  .record({ pick: fc.noBias(fc.nat()), onto: fc.noBias(fc.nat()), part: fc.option(fc.noBias(fc.double({ min: 0, max: 1, noNaN: true })), { freq: 1 }) })
  .map(({ pick, onto, part }) => (plan: Plan) => {
    const free = [...plan.corners.keys()].filter((id) => isFree(plan, id));
    const corner = free[pick % free.length] ?? "none";
    const wall = [...plan.walls.values()][onto % plan.walls.size];
    if (part === null || !wall) return call("attach-end", { corner, to: { corner: [...plan.corners.keys()][onto % plan.corners.size] ?? "none" } });
    return call("attach-end", { corner, to: { wall: wall.id, distance: Math.max(1, distanceBetween(...endsOf(plan, wall)) * part) } });
  });
const wallsOf = (plan: Plan, picks: readonly number[]) => picks.map((pick) => [...plan.walls.keys()][pick % plan.walls.size] ?? "none");
const thicknessAny = fc
  .record({ pick: fc.nat(), thickness: fc.oneof(fc.constantFrom(70, 200, 300), fc.integer({ min: 10, max: 2_000 })) })
  .map(({ pick, thickness }) => (plan: Plan) => call("set-thickness", { wall: wallsOf(plan, [pick])[0] ?? "none", thickness }));
const lockAny = fc
  .record({ picks: fc.array(fc.nat(), { minLength: 1, maxLength: 3 }), locked: fc.boolean() })
  .map(({ picks, locked }) => (plan: Plan) => call("set-locked", { walls: wallsOf(plan, picks), locked }));
const deleteAny = fc
  .array(fc.noBias(fc.nat()), { minLength: 1, maxLength: 2 })
  .map((picks) => (plan: Plan) => call("delete-walls", { walls: wallsOf(plan, picks) }));
const nameAny = fc
  .record({ pick: fc.nat(), name: fc.constantFrom("Kitchen", "Living room", "Office", "") })
  .map(({ pick, name }) => (plan: Plan) => {
    const { rooms } = computed(plan);
    return call("name-room", { ...(rooms[pick % rooms.length]?.labelAt ?? { x: 0, y: 0 }), name });
  });
const startAny = fc
  .constantFrom("rectangle" as const, "l-shape" as const, "blank" as const)
  .map((shape) => () => call("start-plan", { shape }));
const anyCall = fc.oneof({ weight: 6, arbitrary: moveAny }, { weight: 6, arbitrary: moveAnyCorner }, { weight: 6, arbitrary: sizeAny }, { weight: 3, arbitrary: splitAny }, { weight: 4, arbitrary: addAny }, { weight: 5, arbitrary: attachAny }, { weight: 3, arbitrary: thicknessAny }, { weight: 1, arbitrary: lockAny }, { weight: 2, arbitrary: deleteAny }, { weight: 3, arbitrary: nameAny }, { weight: 1, arbitrary: startAny });
const anyAction: fc.Arbitrary<Action> = fc.oneof(
  { weight: 8, arbitrary: anyCall },
  { weight: 1, arbitrary: fc.constantFrom("undo" as const, "redo" as const) },
);

test("random edits keep the plan possible, respect locks and add none, reopen identical, and can all be undone", { timeout: 20_000 }, async () => {
  let asked = 0;
  let changed = 0;
  let refused = 0;
  let joined = 0;
  let deleted = 0;
  let stuck = 0;
  await fc.assert(
    fc.property(fc.constantFrom(...plans), fc.array(anyAction, { minLength: 5, maxLength: 40 }), (start, actions) => {
      const session = new Session(start);
      for (const action of actions) {
        asked += 1;
        const { plan, revision } = session;
        if (typeof action === "string") session[action]();
        else {
          const command = action(plan);
          const answer = session.run({ commands: [command], origin: { kind: "user" } });
          if (command.name === "delete-walls" && answer.status === "refused" && "reason" in answer.refusal && answer.refusal.reason !== "locked") stuck += 1;
          if (command.name === "delete-walls" && answer.status === "accepted") deleted += 1;
          if (command.name !== "set-locked" && command.name !== "start-plan") expectSameLocks(plan, session.plan);
          if (command.name === "attach-end" && answer.status === "accepted") joined += 1;
          if (answer.status !== "accepted") {
            refused += 1;
            expect(session.plan).toBe(plan);
          }
        }
        if (session.plan !== plan) {
          changed += 1;
          expect(session.revision).toBe(revision + 1);
          expect(problemIn(session.plan)).toBeUndefined();
          for (const { outline } of computed(session.plan).rooms) {
            expect(session.plan.rooms.filter((named) => contains(outline, named)).length).toBeLessThanOrEqual(1);
          }
        }
      }
      const last = session.plan;
      expect(reopened(last)).toBe(true);
      const steps = session.history.done.length;
      while (session.undo());
      expect(session.plan).toBe(start);
      for (let i = 0; i < steps; i++) session.redo();
      expect(session.plan).toBe(last);
    }),
    { numRuns: 1_000 },
  );
  // Guards against a test that only ever sees refusals, or none.
  expect(asked).toBeGreaterThan(10_000);
  expect(changed).toBeGreaterThan(2_500);
  expect(refused).toBeGreaterThan(200);
  expect(joined).toBeGreaterThan(100);
  expect(deleted).toBeGreaterThan(200);
  // Only when another wall ends inside the joint that loses a wall, about once in a thousand.
  expect(stuck).toBeLessThan(10);
});
