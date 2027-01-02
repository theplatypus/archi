import { describe, expect, test } from "vitest";
import { type Plan } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { LEFT, TOP, partitioned, rectangle, withLock, withOpening, OneFloor } from "../core/build";

/** At this scale, snapping reaches 80 mm. */
function open(plan: Plan = rectangle, selected: string = TOP) {
  const editor = new Editor(new OneFloor(plan));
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

describe("splitting a wall with openings", () => {
  /** From 2,400 to 3,600, and from 6,400 to 7,600. */
  const withTwo = withOpening(withOpening(rectangle, "a", TOP, 3_000), "b", TOP, 7_000);

  test("every opening stays at its place, in the half where it is", () => {
    const editor = open(withTwo);
    editor.aimCut(TOP, { x: 5_020, y: 0 });
    expect(cutAt(editor)).toBe(5_000);
    editor.cut();
    const { openings } = editor.getState().plan;
    expect(openings.get("a")).toMatchObject({ wall: TOP, at: 3_000 });
    expect(openings.get("b")).toMatchObject({ wall: "w5", at: 2_000 });
    editor.undo();
    expect(editor.getState().plan).toBe(withTwo);
  });

  test.each([2_401, 3_000, 3_599])("on an opening, at %d, it says why and offers no cut, with or without attraction", (x) => {
    for (const freely of [false, true]) {
      const editor = open(withTwo);
      editor.aimCut(TOP, { x, y: 0 }, { freely });
      expect(tool(editor)).toMatchObject({ reason: "There is an opening here", guides: [] });
      expect(tool(editor).cut).toBeUndefined();
      editor.cut();
      expect(editor.getState()).toMatchObject({ plan: withTwo, mode: { kind: "splitting" } });
    }
  });

  test("beside an opening, nothing attracts the cut into it", () => {
    // The middle of the wall, 5,000, is inside. The pointer is not.
    const editor = open(withOpening(rectangle, "a", TOP, 5_560));
    editor.aimCut(TOP, { x: 4_930, y: 0 });
    expect(cutAt(editor)).toBe(4_930);
    // Nor whole centimetres: 4,960 would be inside.
    const uneven = open(withOpening(rectangle, "a", TOP, 5_557));
    uneven.aimCut(TOP, { x: 4_956, y: 0 });
    expect(cutAt(uneven)).toBeCloseTo(4_957, 6);
    const after = open(withOpening(rectangle, "a", TOP, 2_403));
    after.aimCut(TOP, { x: 3_003.5, y: 0 });
    expect(cutAt(after)).toBeCloseTo(3_003, 6);
  });
});
