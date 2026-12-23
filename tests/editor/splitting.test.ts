import { describe, expect, test } from "vitest";
import { type Plan, Session } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { LEFT, TOP, partitioned, rectangle, withLock } from "../core/build";

/** At this scale, snapping reaches 80 mm. */
function open(plan: Plan = rectangle, selected: string = TOP) {
  const editor = new Editor(new Session(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  editor.select([selected]);
  editor.startSplitting();
  return editor;
}

const tool = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "splitting") throw new Error("Not splitting.");
  return mode;
};
const cutAt = (editor: Editor) => {
  const { cut } = tool(editor);
  return cut?.preview.corners.get(cut.corner)?.x;
};

describe("splitting", () => {
  test("aiming shows the cut on whole centimetres and changes nothing", () => {
    const editor = open();
    expect(tool(editor).pointer).toBeUndefined();
    editor.aimCut(TOP, { x: 3_004, y: -120 });
    expect(cutAt(editor)).toBe(3_000);
    expect(shownPlan(editor.getState())).toBe(rectangle);
    editor.aimCut(undefined, { x: 3_000, y: 3_000 });
    expect(tool(editor)).toMatchObject({ guides: [] });
    expect(tool(editor).cut).toBeUndefined();
  });

  test("the middle attracts, unless Alt is held", () => {
    const editor = open();
    editor.aimCut(TOP, { x: 5_070, y: 0 });
    expect(cutAt(editor)).toBe(5_000);
    expect(tool(editor).guides).toHaveLength(1);
    editor.aimCut(TOP, { x: 5_070, y: 0 }, { freely: true });
    expect(cutAt(editor)).toBe(5_070);
  });

  test("a click cuts, selects both halves, ends the tool, and is one step to undo", () => {
    const editor = open();
    editor.aimCut(TOP, { x: 3_000, y: 0 });
    editor.cut();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, selection: [TOP, "w5"] });
    expect(editor.getState().plan.walls.size).toBe(5);
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
    expect(editor.getState().selection).toEqual([TOP]);
  });

  test.each([
    ["near an end", rectangle, 30, "Too short"],
    ["before its start", rectangle, -200, "Too short"],
    ["on a locked wall", withLock(rectangle, TOP), 3_000, "Locked wall"],
  ])("%s it says why, and a click keeps the tool", (_name, plan, x, reason) => {
    const editor = open(plan, LEFT);
    editor.aimCut(TOP, { x, y: 0 });
    expect(tool(editor)).toMatchObject({ reason });
    editor.cut();
    expect(tool(editor).cut).toBeUndefined();
    expect(editor.session.history.done).toEqual([]);
  });

  test("it can't cut where a partition stands", () => {
    const editor = open(partitioned(4_000));
    editor.aimCut(TOP, { x: 4_000, y: 0 });
    expect(tool(editor).reason).toBeDefined();
  });

  test("Escape, or a click away from any wall, leaves the tool", () => {
    for (const leave of [
      (editor: Editor) => press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false }),
      (editor: Editor) => editor.cut(),
    ]) {
      const editor = open();
      editor.aimCut(undefined, { x: 3_000, y: 3_000 });
      leave(editor);
      expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, selection: [TOP] });
      expect(editor.getState().plan).toBe(rectangle);
    }
  });
});
