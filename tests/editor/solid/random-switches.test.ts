// The home in 3D after any edits, undos and switches between the views is the one that the project gives. See SC-007 in spec.md of the 3D view.
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { Session, computed, sameHome, writeProject } from "../../../src/core";
import { sceneOf } from "../../../src/editor/solid/scene";
import { Editor, hasUnsavedChanges, shownCeiling } from "../../../src/editor/store";
import { anyHomeAction, plans } from "../../core/random-actions";
import { homeWith } from "../../core/build";
import { expectSame } from "./reading";

const SIZE = { width: 1_280, height: 800 };
const user = { kind: "user" } as const;
const anySwitch = fc.oneof(
  { weight: 4, arbitrary: fc.constantFrom("solid" as const, "plan" as const) },
  { weight: 2, arbitrary: fc.constantFrom("inside" as const, "fit" as const, "out" as const, "floor" as const) },
);
const anyStep = fc.oneof({ weight: 3, arbitrary: anyHomeAction.map((action) => ({ action })) }, { weight: 2, arbitrary: fc.record({ to: anySwitch, which: fc.nat() }) });

test("1,000 times, the home in 3D is the one of the project after edits, undos and switches, and switching changes nothing", { timeout: 120_000 }, async () => {
  const seen = { changed: 0, undone: 0, switched: 0, inside: 0, walked: 0, solid: 0 };
  await fc.assert(
    fc.property(fc.array(fc.constantFrom(...plans), { minLength: 1, maxLength: 3 }), fc.array(anyStep, { minLength: 8, maxLength: 20 }), (some, steps) => {
      const session = new Session(homeWith(some));
      const editor = new Editor(session, SIZE);
      const { getState: state } = editor;
      for (const step of steps) {
        const before = session.home;
        if ("action" in step) {
          const { action } = step;
          if (action === "undo" || action === "redo") editor[action]();
          else if ("edit" in action) {
            const floor = before.floors[action.on % before.floors.length];
            if (floor && typeof action.edit !== "string") session.on(floor.id).run({ commands: [action.edit(floor.plan)], origin: user });
          } else session.run({ commands: [action.floors(before)], origin: user });
          if (session.home !== before) {
            if (action === "undo") seen.undone += 1;
            else seen.changed += 1;
          }
        } else {
          const was = [session.history.done.length, session.history.undone.length, hasUnsavedChanges(state())];
          switchTo(editor, step, seen);
          seen.switched += 1;
          // Nothing of the project, and no step.
          expect(session.home).toBe(before);
          expect([session.history.done.length, session.history.undone.length, hasUnsavedChanges(state())]).toEqual(was);
        }
        const { home, floor, plan, shows, inside } = state();
        expect(sameHome(home, session.home)).toBe(true);
        if (inside) expect(shows).toBe("solid");
        if (shows === "plan") continue;
        seen.solid += 1;
        expectSame(editor.scene, sceneOf({ home, floor, plan, ceiling: shownCeiling(state()), walls: [] }));
      }
      // A project keeps nothing of where it was seen from.
      expect(writeProject(state().home)).toBe(writeProject(session.home));
    }),
    { numRuns: 1_000 },
  );
  expect(Math.min(...Object.values(seen)), JSON.stringify(seen)).toBeGreaterThan(300);
});

function switchTo(editor: Editor, { to, which }: { to: "solid" | "plan" | "inside" | "fit" | "out" | "floor"; which: number }, seen: { inside: number; walked: number }) {
  const { plan, home } = editor.getState();
  if (to === "solid") editor.showSolid();
  else if (to === "plan") editor.showPlan();
  else if (to === "fit") editor.fit();
  else if (to === "out") editor.goOut();
  else if (to === "floor") editor.showFloor(home.floors[which % home.floors.length]?.id ?? "none");
  else {
    const { rooms } = computed(plan);
    editor.showSolid();
    editor.toggleEntering();
    editor.aimInside(rooms[which % (rooms.length || 1)]?.labelAt);
    editor.goInside();
    const { inside } = editor.getState();
    if (!inside) {
      editor.escape();
      return;
    }
    seen.inside += 1;
    editor.walk(1_000, 0);
    if (editor.getState().inside !== inside) seen.walked += 1;
  }
}
