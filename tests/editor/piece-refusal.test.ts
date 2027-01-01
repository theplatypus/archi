// The reason shown on screen names the piece that has no space.
import { expect, test } from "vitest";
import { call } from "../../src/core";
import { tryOut } from "../../src/editor/modes";
import { TOP, rectangle, withLock, withPiece, OneFloor } from "../core/build";

const furnished = withPiece(rectangle, "f1", 5_000, 4_000, { kind: "double-bed", width: 9_000, depth: 7_000 });
const reasonFor = (plan: typeof furnished, distance: number) => {
  const tried = tryOut(new OneFloor(plan), call("move-wall", { wall: TOP, distance }));
  return tried.ok ? undefined : tried.refused;
};

test("a wall that leaves no space for a piece says which one, without a full stop", () => {
  expect(reasonFor(furnished, 500)).toBeUndefined();
  expect(reasonFor(furnished, 1_500)).toEqual({ reason: "No space for the double bed" });
});

test("a locked wall is still named, and other reasons are as before", () => {
  expect(reasonFor(withLock(furnished, TOP), 500)).toEqual({ reason: "Locked wall", lock: TOP });
  expect(reasonFor(rectangle, 9_000)?.reason).toBe("No space left");
});
