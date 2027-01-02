// Whatever is asked in a home with several floors, each plan stays possible and no edit reaches another floor.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { type Home, Session, findFloor, floorsChanged, readProject, sameHome, tooTallIn, writeProject } from "../../src/core";
import { problemIn } from "../../src/core/plan/rules";
import { act, anyHomeAction, nothingSeen, plans } from "./random-actions";
import { homeWith } from "./build";

const user = { kind: "user" } as const;
const homes = fc.array(fc.constantFrom(...plans), { minLength: 1, maxLength: 3 }).map((some) => homeWith(some, { ground: `s${some.length}` }));

/** Every floor but these is the very same object. */
function expectOnly(before: Home, after: Home, changed: readonly string[]) {
  for (const floor of after.floors) if (!changed.includes(floor.id)) expect(floor).toBe(findFloor(before, floor.id));
  for (const floor of before.floors) if (!changed.includes(floor.id)) expect(findFloor(after, floor.id)).toBe(floor);
}

test("random edits on several floors keep every plan possible, leave the other floors alone, and can all be undone", { timeout: 20_000 }, async () => {
  const seen = { ...nothingSeen(), added: 0, copied: 0, set: 0, removed: 0, ground: 0, elsewhere: 0, high: 0 };
  await fc.assert(
    fc.property(homes, fc.array(anyHomeAction, { minLength: 5, maxLength: 30 }), (start, actions) => {
      const session = new Session(start);
      for (const action of actions) {
        const before = session.home;
        if (action === "undo" || action === "redo") {
          const step = action === "undo" ? session.history.done.at(-1) : session.history.undone.at(-1);
          session[action]();
          expect(session.home).toBe(step ? (action === "undo" ? step.before : step.after) : before);
          continue;
        }
        if ("edit" in action) {
          const id = before.floors[action.on % before.floors.length]?.id ?? "none";
          const floor = session.on(id);
          const view = {
            get plan() {
              return floor.plan;
            },
            get revision() {
              return session.revision;
            },
            run: floor.run,
            undo: () => session.undo(),
            redo: () => session.redo(),
          };
          act(view, action.edit, seen);
          expectOnly(before, session.home, [id]);
          if (session.home !== before && before.floors.length > 1) seen.elsewhere += 1;
        } else {
          const command = action.floors(before);
          const answer = session.run({ commands: [command], origin: user });
          if (answer.status !== "accepted") {
            expect(session.home).toBe(before);
            continue;
          }
          const { floor = "none" } = answer.results[0] ?? {};
          expectOnly(before, session.home, [floor]);
          const now = findFloor(session.home, floor);
          if (command.name === "add-floor") {
            seen.added += 1;
            const plan = now?.plan;
            if (!plan) throw new Error("The new floor is missing.");
            if (plan.walls.size > 0) seen.copied += 1;
            expect(problemIn(plan)).toBeUndefined();
            expect([plan.steps.size, plan.levels.length]).toEqual([0, 0]);
            expect([...plan.walls.values()].some(({ locked }) => locked)).toBe(false);
            expect(session.home.ground).toBe(before.ground);
          } else if (command.name === "set-floor") {
            if (session.home !== before) seen.set += 1;
            expect(now?.plan).toBe(findFloor(before, floor)?.plan);
          } else {
            seen.removed += 1;
            if (before.ground === floor) seen.ground += 1;
            expect(now).toBeUndefined();
          }
          expect(floorsChanged(before, session.home)).toEqual(session.home === before ? [] : [floor]);
        }
        expect(findFloor(session.home, session.home.ground)).toBeDefined();
        for (const { plan, ceiling } of session.home.floors) expect(plan.levels.filter((level) => level.ceiling === undefined && level.height >= ceiling)).toEqual([]);
        if (session.home.floors.some((floor) => tooTallIn(floor).length > 0)) seen.high += 1;
      }
      const last = session.home;
      const reading = readProject(writeProject(last));
      expect("home" in reading && sameHome(reading.home, last)).toBe(true);
      const steps = session.history.done.length;
      while (session.undo());
      expect(session.home).toBe(start);
      for (let i = 0; i < steps; i++) session.redo();
      expect(session.home).toBe(last);
    }),
    { numRuns: 800 },
  );
  // Guards against a test that only ever sees refusals, or none.
  expect(seen.elsewhere).toBeGreaterThan(1_000);
  expect(seen.refused).toBeGreaterThan(50);
  expect(seen.added).toBeGreaterThan(300);
  expect(seen.copied).toBeGreaterThan(100);
  expect(seen.set).toBeGreaterThan(200);
  expect(seen.removed).toBeGreaterThan(150);
  expect(seen.ground).toBeGreaterThan(30);
  // A ceiling is never a reason to refuse.
  expect(seen.high).toBeGreaterThan(50);
  expect(seen.furnished).toBeGreaterThan(50);
  expect(seen.placed).toBeGreaterThan(50);
});
