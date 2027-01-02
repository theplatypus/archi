import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Plan, computed } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, lockInTheWay, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withOpening, OneFloor } from "../core/build";

const open = (plan: Plan = rectangle) => new Editor(new OneFloor(plan));
const key = (editor: Editor, name: string) => press(editor, { key: name, metaKey: false, ctrlKey: false, shiftKey: false });
const thicknessOf = (plan: Plan, wall: string) => plan.walls.get(wall)?.thickness;
const steps = (editor: Editor) => editor.session.history.done.map((step) => step.label);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("deleting", () => {
  test("Delete or Backspace removes the selected wall without a question, as one step to undo", () => {
    for (const name of ["Delete", "Backspace"]) {
      const start = partitioned(4_000);
      const editor = open(start);
      expect(key(editor, name)).toBe(false);
      editor.select(["p"]);
      expect(key(editor, name)).toBe(true);
      expect(computed(editor.getState().plan).rooms).toHaveLength(1);
      expect(editor.getState().selection).toEqual([]);
      expect(steps(editor)).toEqual(["Delete walls"]);
      editor.undo();
      expect(editor.getState().plan).toBe(start);
    }
  });

  test("both halves of a split wall go together", () => {
    const editor = open();
    editor.startSplitting();
    editor.aimCut(TOP, { x: 4_000, y: 0 });
    editor.cut();
    editor.deleteWalls();
    expect(editor.getState().plan.walls.size).toBe(3);
    expect(steps(editor)).toHaveLength(2);
  });

  test("never during a gesture, nor for a wall that is pressed and already gone", () => {
    const editor = open(partitioned(4_000));
    editor.select(["p"]);
    editor.grab({ kind: "wall", id: "p" }, { x: 4_000, y: 4_000 });
    editor.dragTo({ x: 5_000, y: 4_000 });
    expect(key(editor, "Delete")).toBe(false);
    editor.cancel();
    editor.deleteWalls();
    editor.grab({ kind: "wall", id: "p" }, { x: 4_000, y: 4_000 });
    editor.dragTo({ x: 5_000, y: 4_000 });
    expect(editor.getState().mode.kind).toBe("idle");
  });
});

describe("locking", () => {
  test("the button locks and unlocks, one step each", () => {
    const editor = open();
    editor.toggleLock();
    expect(steps(editor)).toEqual([]);
    editor.select([TOP]);
    editor.toggleLock();
    expect(editor.getState().plan.walls.get(TOP)?.locked).toBe(true);
    editor.toggleLock();
    expect(editor.getState().plan.walls.get(TOP)?.locked).toBe(false);
    expect(steps(editor)).toHaveLength(2);
  });

  test("several walls are all locked first, then all unlocked", () => {
    const editor = open(withLock(rectangle, TOP));
    const locks = () => [TOP, LEFT].map((wall) => editor.getState().plan.walls.get(wall)?.locked);
    editor.select([TOP, LEFT]);
    editor.toggleLock();
    expect(locks()).toEqual([true, true]);
    editor.toggleLock();
    expect(locks()).toEqual([false, false]);
  });

  test.each([
    ["deleting", (editor: Editor) => editor.deleteWalls()],
    ["splitting", (editor: Editor) => editor.startSplitting()],
  ])("%s a locked wall lights up its padlock for a moment, and changes nothing", (_name, act) => {
    const plan = withLock(rectangle, TOP);
    const editor = open(plan);
    editor.select([TOP]);
    act(editor);
    expect(lockInTheWay(editor.getState())).toBe(TOP);
    expect(editor.getState()).toMatchObject({ plan, mode: { kind: "idle" }, notice: undefined, refused: { reason: "Locked wall" } });
    vi.advanceTimersByTime(1_000);
    act(editor);
    vi.advanceTimersByTime(1_000);
    expect(lockInTheWay(editor.getState())).toBe(TOP);
    vi.advanceTimersByTime(1_000);
    expect(lockInTheWay(editor.getState())).toBeUndefined();
  });

  test("the padlock that holds a neighbour is lit as long as the drag is refused", () => {
    const editor = open(withLock(partitioned(4_000), TOP));
    editor.grab({ kind: "wall", id: LEFT }, { x: 0, y: 4_000 });
    editor.dragTo({ x: 500, y: 4_000 });
    expect(lockInTheWay(editor.getState())).toBe(TOP);
    editor.dragTo({ x: 0, y: 4_000 });
    expect(lockInTheWay(editor.getState())).toBeUndefined();
    editor.drop();
    // Another reason isn't a lock.
    editor.grab({ kind: "wall", id: "p" }, { x: 4_000, y: 4_000 });
    editor.dragTo({ x: 12_000, y: 4_000 });
    expect(editor.getState().mode).toMatchObject({ kind: "dragging", reason: expect.any(String) as string });
    expect(lockInTheWay(editor.getState())).toBeUndefined();
  });

  test("a size that a lock prevents lights up its padlock too", () => {
    const editor = open(withLock(rectangle, RIGHT));
    const face = computed(rectangle).rooms[0]?.faces.find((other) => other.wall === TOP);
    if (!face) throw new Error("No such face.");
    editor.openSize(face, { x: 5_000, y: 0 });
    editor.typeSize({ text: "900" });
    expect(lockInTheWay(editor.getState())).toBe(RIGHT);
  });
});

describe("typing a thickness", () => {
  test("shows the plan while typing, and Enter applies it as one step", () => {
    const editor = open();
    editor.select([LEFT]);
    editor.toggleSettings();
    editor.typeThickness("20");
    expect(thicknessOf(shownPlan(editor.getState()), LEFT)).toBe(200);
    expect(editor.session.revision).toBe(0);
    editor.applySetting();
    expect(thicknessOf(editor.getState().plan, LEFT)).toBe(200);
    expect(steps(editor)).toEqual(["Set thickness"]);
    expect(editor.getState()).toMatchObject({ panel: "settings", selection: [LEFT], mode: { kind: "idle" } });
    editor.typeThickness("12,5");
    editor.applySetting();
    expect(thicknessOf(editor.getState().plan, LEFT)).toBe(125);
  });

  test("Escape leaves it as it was, then closes the panel", () => {
    const editor = open();
    editor.select([LEFT]);
    editor.toggleSettings();
    editor.typeThickness("20");
    key(editor, "Escape");
    expect(shownPlan(editor.getState())).toBe(rectangle);
    expect(editor.getState().panel).toBe("settings");
    key(editor, "Escape");
    expect(editor.getState()).toMatchObject({ panel: undefined, selection: [LEFT] });
  });

  test.each([
    ["", "Enter a thickness in centimetres"],
    ["abc", "Enter a thickness in centimetres"],
    ["0,5", "From 1 to 200 cm"],
    ["201", "From 1 to 200 cm"],
  ])("%j says why, stays on Enter, and is dropped when doing something else", (text, reason) => {
    const editor = open();
    editor.select([LEFT]);
    editor.typeThickness(text);
    editor.applySetting();
    expect(editor.getState().mode).toMatchObject({ kind: "thickness", text, reason });
    editor.finishTyping();
    expect(editor.getState()).toMatchObject({ plan: rectangle, mode: { kind: "idle" } });
  });

  test("a locked wall keeps its thickness", () => {
    const editor = open(withLock(rectangle, LEFT));
    editor.select([LEFT]);
    editor.typeThickness("20");
    expect(editor.getState().mode).toMatchObject({ reason: "Locked wall" });
    expect(lockInTheWay(editor.getState())).toBe(LEFT);
  });

  test("the settings close when there is no longer a single wall selected", () => {
    const editor = open(partitioned(4_000));
    for (const stop of [() => editor.select([]), () => editor.select([TOP, LEFT]), () => editor.toggleDrawing("wall"), () => editor.deleteWalls()]) {
      editor.cancel();
      editor.select(["p"]);
      editor.toggleSettings();
      expect(editor.getState().panel).toBe("settings");
      stop();
      expect(editor.getState().panel).toBeUndefined();
    }
  });
});

describe("walls with openings", () => {
  const withDoor = withOpening(rectangle, "o", TOP, 3_000, "door");
  const door = (editor: Editor) => editor.getState().plan.openings.get("o");

  test("a wall is deleted with its openings, as one step to undo", () => {
    const plan = withOpening(withOpening(withDoor, "p", TOP, 7_000), "other", LEFT, 4_000);
    const editor = open(plan);
    editor.select([TOP]);
    expect(key(editor, "Delete")).toBe(true);
    expect([...editor.getState().plan.openings.keys()]).toEqual(["other"]);
    expect(steps(editor)).toHaveLength(1);
    expect(editor.getState().notice).toBeUndefined();
    editor.undo();
    expect(editor.getState().plan).toBe(plan);
  });

  test("openings are added, moved, changed and deleted in a locked wall, which stays as it is", () => {
    const editor = open(withLock(withDoor, TOP));
    const { walls, corners } = editor.getState().plan;
    editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));

    editor.togglePlacing("window");
    editor.aimOpening({ x: 7_000, y: 0 });
    editor.placeOpening();
    expect(editor.getState().plan.openings.size).toBe(2);
    editor.deleteOpening();
    expect(editor.getState().plan.openings.size).toBe(1);

    editor.selectOpening("o");
    editor.grab({ kind: "opening", id: "o" }, { x: 3_000, y: 0 });
    editor.dragTo({ x: 4_000, y: 0 }, { freely: true });
    editor.drop();
    expect(door(editor)?.at).toBeCloseTo(4_000, 6);
    editor.grab({ kind: "end-edge", id: "o" }, { x: 4_450, y: 0 });
    editor.dragTo({ x: 4_650, y: 0 });
    editor.drop();
    expect(door(editor)?.width).toBeCloseTo(1_100, 6);
    editor.flipHinges();
    editor.flipSide();
    editor.setOpeningType("sliding");
    expect(door(editor)).toMatchObject({ type: "sliding", opensTo: "left" });

    expect(steps(editor)).toHaveLength(7);
    expect(lockInTheWay(editor.getState())).toBeUndefined();
    expect(editor.getState().plan.walls).toEqual(walls);
    expect(editor.getState().plan.corners).toEqual(corners);
  });
});
