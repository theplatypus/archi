// Whatever is asked, in any order, the plan stays possible. In a separate file from the long session, to run beside it.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { Session } from "../../src/core";
import { act, anyAction, expectAllUndone, nothingSeen, plans } from "./random-actions";

test("random edits keep the plan possible, respect locks and add none, reopen identical, and can all be undone", { timeout: 20_000 }, async () => {
  const seen = nothingSeen();
  await fc.assert(
    fc.property(fc.constantFrom(...plans), fc.array(anyAction, { minLength: 5, maxLength: 40 }), (start, actions) => {
      const session = new Session(start);
      for (const action of actions) act(session, action, seen);
      expectAllUndone(session, start);
    }),
    { numRuns: 2_500 },
  );
  // Guards against a test that only ever sees refusals, or none.
  expect(seen.changed).toBeGreaterThan(4_000);
  expect(seen.refused).toBeGreaterThan(200);
  expect(seen.joined).toBeGreaterThan(100);
  expect(seen.deleted).toBeGreaterThan(200);
  expect(seen.placed).toBeGreaterThan(500);
  expect(seen.slid).toBeGreaterThan(100);
  expect(seen.resized).toBeGreaterThan(75);
  expect(seen.kept).toBeGreaterThan(1_500);
  expect(seen.pushed).toBeGreaterThan(50);
  expect(seen.furnished).toBeGreaterThan(500);
  expect(seen.carried).toBeGreaterThan(200);
  expect(seen.changedPieces).toBeGreaterThan(100);
  expect(seen.stayed).toBeGreaterThan(1_500);
  expect(seen.aside).toBeGreaterThan(100);
  // FR-010: covering an opening is never a reason to refuse.
  expect(seen.covering).toBeGreaterThan(200);
  // Windows that were made to open in another way, and those that went to another wall.
  expect(seen.turned).toBeGreaterThan(50);
  expect(seen.moved).toBeGreaterThan(20);
  expect(seen.stayedInOrOut).toBeGreaterThan(10);
  // Only when another wall ends inside the joint that loses a wall, about once in a thousand.
  expect(seen.stuck).toBeLessThan(10);
});
