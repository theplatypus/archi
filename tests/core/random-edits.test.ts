// Whatever is asked, in any order, the plan stays possible. Each new command joins `anyCall`.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { type Call, type Plan, Session, call, computed, distance as distanceBetween, endsOf, readProject, samePlan, writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { contains } from "../../src/core/plan/vector";
import { problemIn } from "../../src/core/plan/rules";
import { LEFT, partitioned, withWall } from "./build";

const plans: Plan[] = [
  startingPlan("rectangle"),
  startingPlan("l-shape"),
  partitioned(),
  withWall(partitioned(), "q", [0, 3_000, LEFT], [4_000, 3_000, "p"], { kind: "partition", thickness: 70 }),
];

const reopened = (plan: Plan) => {
  const reading = readProject(writeProject(plan));
  return "plan" in reading && samePlan(reading.plan, plan);
};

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
const nameAny = fc
  .record({ pick: fc.nat(), name: fc.constantFrom("Kitchen", "Living room", "Office", "") })
  .map(({ pick, name }) => (plan: Plan) => {
    const { rooms } = computed(plan);
    return call("name-room", { ...(rooms[pick % rooms.length]?.labelAt ?? { x: 0, y: 0 }), name });
  });
const startAny = fc
  .constantFrom("rectangle" as const, "l-shape" as const, "blank" as const)
  .map((shape) => () => call("start-plan", { shape }));
const anyCall = fc.oneof({ weight: 6, arbitrary: moveAny }, { weight: 6, arbitrary: moveAnyCorner }, { weight: 6, arbitrary: sizeAny }, { weight: 3, arbitrary: splitAny }, { weight: 4, arbitrary: addAny }, { weight: 3, arbitrary: nameAny }, { weight: 1, arbitrary: startAny });
const anyAction: fc.Arbitrary<Action> = fc.oneof(
  { weight: 8, arbitrary: anyCall },
  { weight: 1, arbitrary: fc.constantFrom("undo" as const, "redo" as const) },
);

test("random edits keep the plan possible, lock nothing, reopen identical, and can all be undone", { timeout: 20_000 }, async () => {
  let asked = 0;
  let changed = 0;
  let refused = 0;
  await fc.assert(
    fc.property(fc.constantFrom(...plans), fc.array(anyAction, { minLength: 5, maxLength: 40 }), (start, actions) => {
      const session = new Session(start);
      for (const action of actions) {
        asked += 1;
        const { plan, revision } = session;
        if (typeof action === "string") session[action]();
        else {
          const answer = session.run({ commands: [action(plan)], origin: { kind: "user" } });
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
          expect([...session.plan.walls.values()].some((wall) => wall.locked)).toBe(false);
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
});
