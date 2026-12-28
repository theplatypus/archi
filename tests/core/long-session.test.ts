// SC-006: 10,000 random edits that change the plan, one after the other.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { Session } from "../../src/core";
import { act, anyAction, expectAllUndone, nothingSeen } from "./random-actions";
import { partitioned } from "./build";

test("10,000 edits in a row, on one plan and in one session", { timeout: 30_000 }, async () => {
  const seen = nothingSeen();
  const start = partitioned();
  await fc.assert(
    fc.property(fc.array(fc.noBias(anyAction), { minLength: 1_000, maxLength: 1_000, size: "max" }), (some) => {
      const session = new Session(start);
      while (seen.changed < 10_000) for (const action of some) act(session, action, seen);
      expectAllUndone(session, start);
    }),
    { numRuns: 1, endOnFailure: true },
  );
  expect(seen.changed).toBeGreaterThanOrEqual(10_000);
  // SC-004 of doors-and-windows: walls and openings are mixed.
  expect(seen.placed + seen.slid + seen.resized).toBeGreaterThan(1_000);
  expect(seen.kept).toBeGreaterThan(2_000);
  // SC-006 of furniture: so are pieces.
  expect(seen.furnished + seen.carried + seen.changedPieces).toBeGreaterThan(1_000);
  // Mostly about 400, but as few as 60, because the same 1,000 actions repeat.
  expect(seen.aside).toBeGreaterThan(20);
});
