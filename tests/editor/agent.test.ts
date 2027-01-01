// The screen and an agent share one session. No bridge exists yet, so this calls the session directly.
import { expect, test } from "vitest";
import { type Origin, call } from "../../src/core";
import { Editor, hasUnsavedChanges, shownPlan } from "../../src/editor/store";
import { LEFT, RIGHT, partitioned, rectangle, OneFloor } from "../core/build";

const origin: Origin = { kind: "agent", name: "Test agent" };
const from = (session: OneFloor) => ({ origin, sessionId: session.id, baseRevision: session.revision });

test("an open editor follows what an agent does, and the user can undo it", () => {
  const start = partitioned(4_000);
  const session = new OneFloor(start);
  const editor = new Editor(session);
  editor.select(["p"]);
  editor.toggleSettings();
  const answer = session.run({ commands: [call("delete-walls", { walls: ["p"] })], ...from(session) });
  expect(answer.status).toBe("accepted");
  expect(shownPlan(editor.getState())).toBe(session.plan);
  expect(editor.getState()).toMatchObject({ selection: [], panel: undefined });
  expect(hasUnsavedChanges(editor.getState())).toBe(true);
  editor.undo();
  expect(editor.getState().plan).toBe(start);
});

test("the same edit gives the same plan, from a drag or from an agent", () => {
  const editor = new Editor(new OneFloor(rectangle));
  editor.grab({ kind: "wall", id: LEFT }, { x: 0, y: 4_000 });
  editor.dragTo({ x: 1_000, y: 4_000 }, { freely: true });
  editor.drop();
  const session = new OneFloor(rectangle);
  // The left wall goes up, so its right is towards the room.
  session.run({ commands: [call("move-wall", { wall: LEFT, distance: 1_000 })], ...from(session) });
  expect(session.plan).toEqual(editor.getState().plan);
});

test("an agent that saw the plan before the user's last edit is told so", () => {
  const session = new OneFloor(rectangle);
  const editor = new Editor(session);
  const seen = from(session);
  editor.select([RIGHT]);
  editor.toggleLock();
  expect(session.run({ commands: [call("set-thickness", { wall: LEFT, thickness: 200 })], ...seen })).toMatchObject({ status: "outdated", revision: 1 });
});
