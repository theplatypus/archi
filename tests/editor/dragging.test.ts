import { describe, expect, test, vi } from "vitest";
import { type Plan, Session } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import type { Grip } from "../../src/editor/modes";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withWall } from "../core/build";

/** At this scale, snapping reaches 80 mm. */
function open(plan: Plan = rectangle) {
  const editor = new Editor(new Session(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  return editor;
}

const wall = (id: string): Grip => ({ kind: "wall", id });
const corner = (id: string): Grip => ({ kind: "corner", id });
const shown = (editor: Editor, id: string) => {
  const { x, y } = shownPlan(editor.getState()).corners.get(id) ?? { x: Number.NaN, y: Number.NaN };
  return [x, y];
};
const mode = (editor: Editor) => {
  const { mode: current } = editor.getState();
  if (current.kind !== "dragging") throw new Error("Not dragging");
  return current;
};

describe("dragging", () => {
  test("a wall follows sideways, in whole centimetres, and is one step to undo", () => {
    const editor = open();
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    for (const x of [100, 700, 1_003]) editor.dragTo({ x, y: 4_000 + x });
    expect(shown(editor, "c1")).toEqual([1_000, 0]);
    expect(editor.session.revision).toBe(0);
    editor.drop();
    expect(editor.getState().plan.corners.get("c4")).toMatchObject({ x: 1_000, y: 8_000 });
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
  });

  test("a corner keeps its distance to the pointer that holds it", () => {
    const editor = open();
    editor.grab(corner("c1"), { x: -150, y: -150 });
    editor.dragTo({ x: -1_650, y: -850 });
    expect(shown(editor, "c1")).toEqual([-1_500, -700]);
  });

  test("it stops at the last possible place, says why, and goes on when the pointer comes back", () => {
    const editor = open();
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    editor.dragTo({ x: 5_000, y: 4_000 });
    editor.dragTo({ x: 13_000, y: 4_000 });
    expect(mode(editor).reason).toBe("No space left");
    const [x = 0] = shown(editor, "c1");
    expect(x).toBeGreaterThan(9_800);
    expect(x).toBeLessThan(10_000);
    expect(x % 10).toBe(0);
    editor.dragTo({ x: 14_000, y: 4_000 });
    expect(shown(editor, "c1")).toEqual([x, 0]);
    editor.dragTo({ x: 6_000, y: 4_000 });
    expect(mode(editor).reason).toBeUndefined();
    expect(shown(editor, "c1")).toEqual([6_000, 0]);
  });

  test("a single jump to an impossible place lands as close as possible", () => {
    const editor = open();
    editor.grab(corner("c1"), { x: 0, y: 0 });
    editor.dragTo({ x: 14_000, y: 0 });
    expect(mode(editor).reason).toBeDefined();
    expect(shown(editor, "c1")).toEqual([9_920, 0]);
  });

  test("a locked wall holds, and nothing is added to undo", () => {
    const editor = open(withLock(rectangle, TOP));
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    editor.dragTo({ x: 500, y: 4_000 });
    expect(mode(editor).reason).toBe("Locked wall");
    editor.drop();
    expect(editor.session.history.done).toEqual([]);
  });

  test("Escape, an interruption or undo drops the drag", () => {
    const editor = open();
    for (const stop of [() => press(editor, key("Escape")), () => editor.cancel()]) {
      editor.grab(wall(LEFT), { x: 0, y: 0 });
      editor.dragTo({ x: 900, y: 0 });
      stop();
      editor.dragTo({ x: 950, y: 0 });
      editor.drop();
      expect(shownPlan(editor.getState())).toBe(rectangle);
      expect(editor.session.history.done).toEqual([]);
    }
    editor.grab(wall(LEFT), { x: 0, y: 0 });
    editor.dragTo({ x: 900, y: 0 });
    editor.drop();
    editor.grab(wall(RIGHT), { x: 0, y: 0 });
    editor.dragTo({ x: 900, y: 0 });
    editor.undo();
    expect(shownPlan(editor.getState())).toBe(rectangle);
  });

  test("a drag that comes back to where it began adds no step", () => {
    const editor = open();
    editor.grab(wall(LEFT), { x: 0, y: 0 });
    editor.dragTo({ x: 900, y: 0 });
    editor.dragTo({ x: 2, y: 0 });
    editor.drop();
    expect(editor.session.history.done).toEqual([]);
  });
});

describe("snapping", () => {
  const slanted = () => {
    const editor = open();
    editor.grab(corner("c1"), { x: 0, y: 0 });
    editor.dragTo({ x: 2_000, y: 1_500 });
    editor.drop();
    return editor;
  };

  test("a corner is attracted to being level with another, and shows it", () => {
    const editor = slanted();
    editor.grab(corner("c1"), { x: 2_000, y: 1_500 });
    editor.dragTo({ x: 3_000, y: 70 });
    expect(shown(editor, "c1")).toEqual([3_000, 0]);
    expect(mode(editor).guides).toHaveLength(1);
    editor.dragTo({ x: 3_000, y: 90 });
    expect(shown(editor, "c1")).toEqual([3_000, 90]);
    expect(mode(editor).guides).toEqual([]);
  });

  test("a wall is attracted to a corner that isn't its own, which closes the step of an L-shape", () => {
    const editor = open(startingPlan("l-shape"));
    editor.grab(wall("w3"), { x: 7_000, y: 4_000 });
    editor.dragTo({ x: 7_000, y: 8_950 });
    expect(mode(editor).guides).toMatchObject([{ through: { id: "c5" } }]);
    expect(shownPlan(editor.getState()).walls.has("w4")).toBe(false);
  });

  test("an attached corner is attracted along its wall", () => {
    const plan = withWall(partitioned(4_000), "q", [6_000, 0, TOP], [6_000, 3_000], { thickness: 70 });
    const editor = open(plan);
    editor.grab(corner("p-b"), { x: 4_000, y: 8_000 });
    editor.dragTo({ x: 5_950, y: 7_000 });
    expect(shown(editor, "p-b")).toEqual([6_000, 8_000]);
    expect(mode(editor).guides).toHaveLength(1);
  });

  test("Alt and the Snap button turn it off, and it leaves nothing in the plan", () => {
    const editor = slanted();
    editor.grab(corner("c1"), { x: 2_000, y: 1_500 });
    editor.dragTo({ x: 3_000, y: 70 }, { freely: true });
    expect(shown(editor, "c1")).toEqual([3_000, 70]);
    editor.cancel();
    editor.toggleSnap();
    editor.grab(corner("c1"), { x: 2_000, y: 1_500 });
    editor.dragTo({ x: 3_000, y: 70 });
    expect(shown(editor, "c1")).toEqual([3_000, 70]);
    editor.toggleSnap();
    editor.dragTo({ x: 3_000, y: 60 });
    editor.drop();
    expect(editor.getState().plan.corners.get("c1")).toEqual({ id: "c1", x: 3_000, y: 0 });
  });
});

const key = (name: string, held: Partial<{ metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }> = {}) => ({
  key: name,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  ...held,
});

describe("keys", () => {
  test.each([
    ["⌘Z", key("z", { metaKey: true }), "undo"],
    ["Ctrl+Z", key("z", { ctrlKey: true }), "undo"],
    ["Shift+⌘Z", key("Z", { metaKey: true, shiftKey: true }), "redo"],
    ["Ctrl+Y", key("y", { ctrlKey: true }), "redo"],
  ] as const)("%s", (_name, pressed, action) => {
    const editor = open();
    const spy = vi.spyOn(editor, action);
    expect(press(editor, pressed)).toBe(true);
    expect(spy).toHaveBeenCalledOnce();
    expect(press(editor, { ...pressed, metaKey: false, ctrlKey: false })).toBe(false);
  });

  test("Escape clears the selection when nothing else is going on", () => {
    const editor = open();
    editor.select([LEFT]);
    press(editor, key("Escape"));
    expect(editor.getState().selection).toEqual([]);
  });
});
