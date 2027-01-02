// Which floor is shown, and what happens when it changes. See "Showing another floor" in data-model.md of several levels.
import { describe, expect, test } from "vitest";
import { type Home, Session, call, writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import type { Files } from "../../src/editor/files";
import { otherFloorOf, planToFit } from "../../src/editor/floors";
import { Editor, hasUnsavedChanges } from "../../src/editor/store";
import { fit } from "../../src/editor/view";
import { LEFT, RIGHT, TOP, homeWith, partitioned, rectangle, withOpening, withPiece } from "../core/build";

const user = { kind: "user" } as const;
const SIZE = { width: 1_280, height: 800 };
const full = withPiece(withOpening(rectangle, "o1", TOP, 5_000), "f1", 5_000, 4_000);
const three = homeWith([partitioned(), rectangle, full]);

function open(home: Home = three, files?: Files) {
  const editor = new Editor(new Session(home), SIZE, files);
  const shown = () => editor.getState().floor;
  const steps = () => editor.session.history.done.length;
  const change = (floor: string) => editor.session.run({ commands: [call("set-thickness", { floor, wall: LEFT, thickness: 200 })], origin: user });
  return { editor, shown, steps, change, state: editor.getState };
}

describe("showing another floor", () => {
  test("starts with the ground floor", () => {
    const { shown, state } = open({ ...three, ground: "s2" });
    expect(shown()).toBe("s2");
    expect(state().plan).toBe(rectangle);
  });

  test("keeps zoom and place, clears the selection, and is no step", () => {
    const { editor, shown, steps, state } = open();
    editor.look((view) => ({ ...view, scale: 0.05, x: 17 }));
    const { view } = state();
    for (const select of [() => editor.select([TOP]), () => editor.selectOpening("o1"), () => editor.selectPieceAt({ x: 5_000, y: 4_000 })]) {
      editor.showFloor("s3");
      select();
      editor.showFloor("s2");
      expect(state()).toMatchObject({ selection: [], opening: undefined, piece: undefined });
    }
    expect(shown()).toBe("s2");
    expect(state().plan).toBe(rectangle);
    expect(state().view).toBe(view);
    expect(steps()).toBe(0);
    expect(hasUnsavedChanges(state())).toBe(false);
  });

  test("the same one, or one that isn't there, changes nothing", () => {
    const { editor, state } = open();
    editor.select([TOP]);
    for (const floor of ["s1", "s9"]) editor.showFloor(floor);
    expect(state()).toMatchObject({ floor: "s1", selection: [TOP] });
  });

  test("keeps what is being typed if it is possible, on the floor where it was typed", () => {
    const { editor, steps, state } = open();
    editor.select([TOP]);
    editor.typeThickness("20");
    editor.showFloor("s2");
    expect(steps()).toBe(1);
    expect(state().home.floors[0]?.plan.walls.get(TOP)?.thickness).toBe(200);
    expect(state().home.floors[1]).toBe(three.floors[1]);
    editor.select([TOP]);
    editor.typeThickness("nonsense");
    editor.showFloor("s1");
    expect(steps()).toBe(1);
    expect(state().mode.kind).toBe("idle");
  });

  test("ends a chain of walls, and keeps the tool", () => {
    const { editor, state } = open(homeWith([startingPlan("blank"), startingPlan("blank")]));
    editor.toggleDrawing("wall");
    editor.aimWall({ x: 0, y: 0 });
    editor.placeEnd();
    expect(state().mode).toMatchObject({ kind: "drawing", start: {} });
    editor.showFloor("s2");
    expect(state().mode).toEqual({ kind: "drawing", wallKind: "wall", guides: [], typed: "" });
  });

  test("edits are on the shown floor only", () => {
    const { editor, state } = open();
    editor.showFloor("s3");
    editor.select([RIGHT]);
    editor.toggleLock();
    expect(state().home.floors.map(({ plan }) => plan.walls.get(RIGHT)?.locked)).toEqual([false, false, true]);
  });
});

describe("adding a floor", () => {
  test("shows it, as one step", () => {
    const { editor, shown, steps, state } = open(homeWith([partitioned()]));
    const { view } = state();
    editor.addFloor("above", "same");
    expect(shown()).toBe("s2");
    expect(state().plan).toEqual(rectangle);
    editor.addFloor("below", "none");
    expect(shown()).toBe("s3");
    expect(state().plan.walls.size).toBe(0);
    expect(state().view).toBe(view);
    expect(steps()).toBe(2);
  });

  test("says why there are no walls to copy, and stays", () => {
    const { editor, shown, state } = open(homeWith([startingPlan("blank")]));
    editor.addFloor("above", "same");
    expect(shown()).toBe("s1");
    expect(state().refused?.reason).toBe("Ground floor has no closed room, so there are no outside walls to copy");
  });

  test("a blank one fits like the one next to it", () => {
    const moved = { ...rectangle, corners: new Map([...rectangle.corners].map(([id, corner]) => [id, { ...corner, x: corner.x + 40_000 }])) };
    const { editor, state } = open(homeWith([moved]));
    editor.addFloor("above", "none");
    editor.look((view) => ({ ...view, x: 0 }));
    editor.fit();
    expect(state().view).toEqual(fit(moved, SIZE));
    editor.resize({ width: 1_000, height: 800 });
    expect(state().view).toEqual(fit(moved, { width: 1_000, height: 800 }));
    // The nearest one below, or else above, that isn't blank either.
    const blank = startingPlan("blank");
    expect(planToFit(homeWith([rectangle, moved, blank, full]), "s3")).toBe(moved);
    expect(planToFit(homeWith([blank, blank, full]), "s1")).toBe(full);
    expect(planToFit(homeWith([blank]), "s1")).toBe(blank);
  });
});

describe("undo and redo", () => {
  test("show the floor that the step is about, and stay when it is the shown one", () => {
    const { editor, shown, change } = open();
    change("s1");
    editor.showFloor("s3");
    change("s3");
    editor.undo();
    expect(shown()).toBe("s3");
    editor.undo();
    expect(shown()).toBe("s1");
    editor.showFloor("s2");
    editor.redo();
    expect(shown()).toBe("s1");
    editor.redo();
    expect(shown()).toBe("s3");
  });

  test("of a step about several floors, stay on one of them or show the lowest", () => {
    const { editor, shown } = open();
    const lock = (floor: string) => call("set-locked", { floor, walls: [TOP], locked: true });
    editor.session.run({ commands: [lock("s3"), lock("s2")], origin: user });
    editor.showFloor("s3");
    editor.undo();
    expect(shown()).toBe("s3");
    editor.showFloor("s1");
    editor.redo();
    expect(shown()).toBe("s2");
  });

  test("of a floor that was added, show the nearest one, then that floor again", () => {
    const { editor, shown } = open();
    editor.addFloor("above", "none");
    editor.undo();
    expect(shown()).toBe("s3");
    editor.showFloor("s1");
    editor.redo();
    expect(shown()).toBe("s4");
  });

  test("a floor that is deleted leaves the one below, or else above, and comes back with undo", () => {
    for (const [floor, next] of [["s3", "s2"], ["s2", "s1"], ["s1", "s2"]] as const) {
      const { editor, shown } = open();
      editor.showFloor(floor);
      editor.session.run({ commands: [call("delete-floor", { floor })], origin: user });
      expect(shown()).toBe(next);
      editor.undo();
      expect(shown()).toBe(floor);
    }
  });

  test("the floor of a step is named only when it is another one", () => {
    const { editor, change, state } = open();
    change("s1");
    const name = () => {
      const { done, undone } = editor.session.history;
      const step = done.at(-1) ?? undone.at(-1);
      return step && otherFloorOf(step, state().home, state().floor);
    };
    expect(name()).toBeUndefined();
    editor.showFloor("s2");
    expect(name()).toBe("Ground floor");
    editor.undo();
    editor.addFloor("above", "none");
    editor.showFloor("s1");
    expect(name()).toBe("Floor 3");
    // Gone from the home by now.
    editor.undo();
    editor.showFloor("s1");
    expect(name()).toBe("Floor 3");
  });
});

describe("the project", () => {
  test("opens on its ground floor, whatever was shown", async () => {
    const other = { ...three, ground: "s2" };
    const files: Files = { choose: () => Promise.resolve({ file: { name: "House.archi" }, read: () => Promise.resolve(writeProject(other)) }), save: () => Promise.resolve(undefined) };
    const { editor, shown, state } = open(three, files);
    editor.showFloor("s3");
    await editor.open();
    expect(shown()).toBe("s2");
    expect(state().home).toEqual(other);
    await editor.newProject();
    expect(state().home.floors).toHaveLength(1);
    expect(shown()).toBe("s1");
  });

  test("has unsaved changes on a floor that isn't shown", () => {
    const { editor, change, state } = open();
    change("s1");
    editor.showFloor("s3");
    expect(hasUnsavedChanges(state())).toBe(true);
    editor.undo();
    expect(hasUnsavedChanges(state())).toBe(false);
  });

  test("starting again is about the shown floor", () => {
    const { editor, state } = open();
    editor.showFloor("s3");
    editor.startAgain("blank");
    expect(state().plan.walls.size).toBe(0);
    expect(state().home.floors.slice(0, 2)).toEqual(three.floors.slice(0, 2));
    expect(state().view).toEqual(fit(rectangle, SIZE));
  });
});
