// Drawing, selecting, dragging and typing steps. See "Drawing a step" and "The selected step" in contracts/editor.md of levels.
import { describe, expect, test } from "vitest";
import { type Plan, type Point, Session, call, levelAt } from "../../src/core";
import type { DrawingStep, MovingStep } from "../../src/editor/steps";
import { isAttached } from "../../src/editor/snapping";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { BOTTOM, LEFT, OneFloor, RIGHT, TOP, homeWith, rectangle, withLevels, withOpening, withPiece, withStep, withWall } from "../core/build";

/** Snapping reaches 80 mm, and joining 100 mm. */
function open(plan: Plan = rectangle) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  const state = editor.getState;
  return {
    editor,
    state,
    done: () => editor.session.history.done.length,
    drawing: () => state().mode as DrawingStep,
    moving: () => state().mode as MovingStep,
    aim: (x: number, y: number, freely = false) => editor.aimStep({ x, y }, { freely }),
    click: (x: number, y: number, freely = false) => {
      editor.aimStep({ x, y }, { freely });
      editor.placeStepPoint();
    },
    step: () => [...state().plan.steps.values()].at(-1),
    key: (key: string) => press(editor, { key, metaKey: false, ctrlKey: false, shiftKey: false }),
  };
}

const divided = withLevels(withStep(rectangle, "t1", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, -300]);
const platform = withLevels(withStep(rectangle, "t1", [[2_000, 2_000], [5_000, 2_000], [5_000, 4_000], [2_000, 4_000]]), [3_000, 3_000, 150]);

describe("drawing a step", () => {
  test("from wall to wall is one step to undo, and leaves the smaller level ready", () => {
    const { editor, state, done, click, aim, drawing, step } = open();
    editor.toggleDrawingStep();
    click(3_000, 0);
    aim(3_010, 7_980);
    expect(drawing().next?.step).toBeDefined();
    expect(shownPlan(state()).steps.size).toBe(1);
    expect(state().plan.steps.size).toBe(0);
    editor.placeStepPoint();
    expect(done()).toBe(1);
    expect(state().mode.kind).toBe("idle");
    expect(step()).toMatchObject({ from: { wall: TOP }, to: { wall: BOTTOM }, closed: false });
    expect(step()?.points.map(({ x }) => Math.round(x))).toEqual([3_000, 3_000]);
    expect(state().panel).toBe("level");
    expect(levelAt(state().plan, state().level ?? { x: 0, y: 0 })).toMatchObject({ height: 150 });
    expect(state().level?.x).toBeLessThan(3_000);
    editor.session.undo();
    expect(state().plan.steps.size).toBe(0);
    expect(state().level).toBeUndefined();
    expect(state().panel).toBeUndefined();
  });

  test("with corners in it", () => {
    const { editor, click, step, done } = open();
    editor.toggleDrawingStep();
    for (const [x, y] of [[3_000, 0], [3_000, 4_000], [0, 4_000]] as const) click(x, y);
    expect(done()).toBe(1);
    expect(step()?.points).toHaveLength(3);
    expect(step()).toMatchObject({ from: { wall: TOP }, to: { wall: LEFT } });
  });

  test("away from the walls closes at its first point", () => {
    const { editor, click, aim, drawing, step, done, state } = open();
    editor.toggleDrawingStep();
    for (const [x, y] of [[2_000, 2_000], [5_000, 2_000], [5_000, 4_000], [2_000, 4_000]] as const) click(x, y);
    expect(done()).toBe(0);
    aim(2_040, 2_060);
    expect(drawing().next).toBeDefined();
    editor.placeStepPoint();
    expect(step()).toMatchObject({ closed: true });
    expect(step()?.points).toHaveLength(4);
    expect(levelAt(state().plan, { x: 3_000, y: 3_000 })?.height).toBe(150);
  });

  test("away from the walls can't end on one, or on another step", () => {
    for (const plan of [rectangle, withStep(rectangle, "t1", [[8_000, 0], [8_000, 8_000]], TOP, BOTTOM)]) {
      const { editor, click, aim, drawing, done } = open(plan);
      editor.toggleDrawingStep();
      click(5_000, 3_000);
      aim(plan === rectangle ? 10_000 : 8_000, 3_000);
      expect(drawing().reason).toBe("Go back to the start to close it");
      const { points } = drawing();
      editor.placeStepPoint();
      expect(drawing().points).toEqual(points);
      expect(done()).toBe(0);
    }
  });

  test("starts and ends on another step", () => {
    const { editor, click, step } = open(divided);
    editor.toggleDrawingStep();
    click(4_030, 3_000);
    click(9_960, 3_010);
    expect(step()).toMatchObject({ from: { step: "t1" }, to: { wall: RIGHT } });
    expect(step()?.points[0]).toMatchObject({ x: 4_000, y: 3_000 });
  });

  test("goes on from another step without a reason against it", () => {
    const { editor, click, aim, drawing } = open(divided);
    editor.toggleDrawingStep();
    click(4_000, 3_000);
    aim(6_000, 5_000);
    expect(drawing().reason).toBeUndefined();
    editor.placeStepPoint();
    expect(drawing().points).toHaveLength(2);
  });

  test("from a wall, beside its start, ends on that wall and doesn't close", () => {
    const { editor, click, step } = open();
    editor.toggleDrawingStep();
    for (const [x, y] of [[3_000, 0], [3_000, 2_000], [5_000, 2_000], [3_095, 10]] as const) click(x, y);
    expect(step()).toMatchObject({ closed: false, from: { wall: TOP }, to: { wall: TOP } });
  });

  test("is attracted to right angles, to corners and to points of steps, but not while Alt is held", () => {
    const { editor, click, aim, drawing } = open(platform);
    editor.toggleDrawingStep();
    click(7_000, 0);
    aim(7_060, 3_950);
    expect(drawing().aim?.at).toEqual({ x: 7_000, y: 4_000 });
    expect(drawing().guides).not.toEqual([]);
    aim(7_060, 3_950, true);
    expect(drawing().aim?.at).toEqual({ x: 7_060, y: 3_950 });
    // Alt leaves joining a wall alone.
    aim(7_060, 7_950, true);
    expect(isAttached(drawing().aim ?? { place: { x: 0, y: 0 }, at: { x: 0, y: 0 } })).toBe(true);
  });

  test("takes typed lengths", () => {
    const { editor, click, aim, drawing, key, step } = open();
    editor.toggleDrawingStep();
    click(3_000, 0);
    aim(3_000, 1_000);
    for (const each of ["2", "5", "0"]) key(each);
    expect(drawing()).toMatchObject({ typed: "250", aim: { at: { x: 3_000, y: 2_500 } } });
    key("Enter");
    expect(drawing().points).toHaveLength(2);
    aim(1_000, 2_500);
    for (const each of ["3", "0", "0"]) key(each);
    key("Enter");
    expect(step()).toMatchObject({ to: { wall: LEFT } });
    expect(step()?.points).toHaveLength(3);
  });

  test.each([
    ["5", "Too short: at least 8 cm"],
    ["99999", "At most 10,000 cm"],
  ])("a length of %s cm is refused before the click", (text) => {
    const { editor, click, aim, drawing, key } = open();
    editor.toggleDrawingStep();
    click(3_000, 0);
    aim(3_000, 1_000);
    for (const each of text) key(each);
    expect(drawing().reason).toBeDefined();
    key("Enter");
    expect(drawing().points).toHaveLength(1);
  });

  test("says why it can't go on, before the click", () => {
    const { editor, click, aim, drawing } = open(divided);
    editor.toggleDrawingStep();
    aim(-2_000, 3_000);
    expect(drawing().reason).toBe("A step stays inside a room");
    editor.placeStepPoint();
    expect(drawing().points).toEqual([]);
    click(2_000, 0);
    aim(6_000, 4_000);
    expect(drawing().reason).toBe("Steps can't cross");
    editor.placeStepPoint();
    expect(drawing().points).toHaveLength(1);
  });

  test("Escape first drops the step, then the tool, then the panel", () => {
    const { editor, state, click, drawing, done } = open();
    editor.toggleBuild();
    editor.toggleDrawingStep();
    click(3_000, 0);
    click(3_000, 3_000);
    editor.escape();
    expect(drawing()).toMatchObject({ kind: "drawing-step", points: [] });
    editor.escape();
    expect(state()).toMatchObject({ mode: { kind: "idle" }, panel: "build" });
    editor.escape();
    expect(state().panel).toBeUndefined();
    expect(done()).toBe(0);
  });

  test("another tool drops it", () => {
    const { editor, state, click } = open();
    editor.toggleDrawingStep();
    click(3_000, 0);
    editor.toggleDrawing("partition");
    expect(state().mode).toMatchObject({ kind: "drawing", wallKind: "partition" });
    expect(state().plan.steps.size).toBe(0);
  });

  test("starts again after an assistant's change", () => {
    const { editor, click, drawing } = open();
    editor.toggleDrawingStep();
    click(3_000, 0);
    editor.letAssistant(() => editor.session.run({ commands: [call("set-thickness", { wall: LEFT, thickness: 200 })], origin: { kind: "user" } }), () => ({ floors: [], parts: [] }));
    expect(drawing()).toMatchObject({ kind: "drawing-step", points: [] });
  });
});

describe("selecting a step", () => {
  test("is never together with something else", () => {
    const { editor, state } = open(withPiece(withOpening(divided, "o1", TOP, 7_000), "f1", 7_000, 4_000));
    const others: (() => void)[] = [
      () => editor.select([TOP]),
      () => editor.selectOpening("o1"),
      () => editor.selectPieceAt({ x: 7_000, y: 4_000 }),
      () => editor.openLevel({ x: 1_000, y: 1_000 }),
    ];
    for (const select of others) {
      select();
      editor.selectStep("t1", 0);
      expect(state()).toMatchObject({ selection: [], opening: undefined, piece: undefined, level: undefined, step: { id: "t1", line: 0 } });
      select();
      expect(state().step).toBeUndefined();
    }
  });

  test("Delete removes it, and the heights go with it", () => {
    const { editor, state, done, key } = open(divided);
    editor.selectStep("t1", 0);
    key("Delete");
    expect(state().plan.steps.size).toBe(0);
    expect(state().step).toBeUndefined();
    expect(done()).toBe(1);
  });

  test("one that is gone, or never was, isn't selected", () => {
    const { editor, state } = open(divided);
    editor.selectStep("t9", 0);
    expect(state().step).toBeUndefined();
    editor.selectStep("t1", 0);
    editor.session.run({ commands: [call("delete-steps", { steps: ["t1"] })], origin: { kind: "user" } });
    expect(state().step).toBeUndefined();
  });
});

describe("dragging", () => {
  const drag = (plan: Plan, held: { kind: "step-line" | "step-point"; at: number }, from: Point, ...to: readonly Point[]) => {
    const opened = open(plan);
    opened.editor.selectStep("t1", held.kind === "step-line" ? held.at : 0);
    opened.editor.grab({ ...held, id: "t1" }, from);
    for (const point of to) opened.editor.dragTo(point);
    return opened;
  };

  test("a line moves sideways in whole centimetres, as one step to undo", () => {
    const { editor, state, done, step } = drag(divided, { kind: "step-line", at: 0 }, { x: 4_000, y: 3_000 }, { x: 4_500, y: 3_300 }, { x: 5_003, y: 5_000 });
    expect(shownPlan(state()).steps.get("t1")?.points.map(({ x }) => Math.round(x))).toEqual([5_000, 5_000]);
    editor.drop();
    expect(done()).toBe(1);
    expect(step()?.points.map(({ y }) => Math.round(y))).toEqual([0, 8_000]);
    expect(state().step).toEqual({ id: "t1", line: 0 });
    expect(levelAt(state().plan, { x: 4_500, y: 3_000 })?.height).toBe(-300);
  });

  test("a line of a platform takes its neighbours along", () => {
    const { editor, step } = drag(platform, { kind: "step-line", at: 1 }, { x: 5_000, y: 3_000 }, { x: 6_000, y: 3_000 });
    editor.drop();
    expect(step()?.points.map(({ x }) => Math.round(x))).toEqual([2_000, 6_000, 6_000, 2_000]);
  });

  test("a point goes where the pointer is, and an end stays on its wall", () => {
    const corner = drag(platform, { kind: "step-point", at: 2 }, { x: 5_000, y: 4_000 }, { x: 6_003, y: 4_998 });
    corner.editor.drop();
    expect(corner.step()?.points[2]).toEqual({ x: 6_000, y: 5_000 });
    const end = drag(divided, { kind: "step-point", at: 1 }, { x: 4_000, y: 8_000 }, { x: 5_002, y: 6_000 });
    end.editor.drop();
    expect(end.step()?.to).toEqual({ wall: BOTTOM });
    expect(Math.round(end.step()?.points[1]?.x ?? 0)).toBe(5_000);
  });

  test("an end goes to another wall under the pointer", () => {
    const { editor, step } = drag(divided, { kind: "step-point", at: 1 }, { x: 4_000, y: 8_000 }, { x: 9_950, y: 5_000 });
    editor.drop();
    expect(step()?.to).toEqual({ wall: RIGHT });
  });

  test("stops at the last possible place, and says why", () => {
    const { editor, moving, step, done } = drag(divided, { kind: "step-line", at: 0 }, { x: 4_000, y: 3_000 }, { x: 15_000, y: 3_000 });
    expect(moving().reason).toBeDefined();
    const shown = moving().preview.steps.get("t1")?.points[0]?.x ?? 0;
    expect(shown).toBeGreaterThan(9_000);
    expect(shown).toBeLessThan(10_001);
    editor.drop();
    expect(done()).toBe(1);
    expect(step()?.points[0]?.x).toBe(shown);
  });

  test("selects what was dragged", () => {
    const { editor, state } = open(platform);
    editor.grab({ kind: "step-line", id: "t1", at: 2 }, { x: 3_000, y: 4_000 });
    editor.dragTo({ x: 3_000, y: 5_000 });
    editor.drop();
    expect(state().step).toEqual({ id: "t1", line: 2 });
  });

  test("Escape puts it back", () => {
    const { editor, state, done } = drag(divided, { kind: "step-line", at: 0 }, { x: 4_000, y: 3_000 }, { x: 5_000, y: 3_000 });
    editor.escape();
    expect(shownPlan(state())).toBe(divided);
    expect(done()).toBe(0);
    expect(state().step).toEqual({ id: "t1", line: 0 });
  });

  test("back where it began is nothing to undo", () => {
    const { editor, done } = drag(divided, { kind: "step-line", at: 0 }, { x: 4_000, y: 3_000 }, { x: 5_000, y: 3_000 }, { x: 4_000, y: 3_000 });
    editor.drop();
    expect(done()).toBe(0);
  });
});

describe("typing a distance to a wall", () => {
  const typing = (side: "left" | "right", text: string, plan = divided) => {
    const opened = open(plan);
    opened.editor.selectStep("t1", 0);
    opened.editor.openStepSize({ side, part: 0.5 });
    opened.editor.typeStepSize(text);
    return opened;
  };

  test("says what it is now", () => {
    const { editor, state } = open(divided);
    editor.selectStep("t1", 0);
    // The step goes down, so its left is on the right of the screen.
    editor.openStepSize({ side: "left", part: 0.5 });
    expect(state().mode).toMatchObject({ kind: "step-size", text: "600" });
    editor.openStepSize({ side: "right", part: 0.5 });
    expect(state().mode).toMatchObject({ text: "400" });
  });

  test.each([
    ["left", "250", 7_500],
    ["right", "250", 2_500],
    ["right", "512,5", 5_125],
  ] as const)("on the %s, %s cm moves the line", (side, text, x) => {
    const { editor, state, done, step } = typing(side, text);
    editor.applySize();
    expect(step()?.points.map((point) => Math.round(point.x))).toEqual([x, x]);
    expect(done()).toBe(1);
    expect(state().mode.kind).toBe("idle");
    expect(state().step).toEqual({ id: "t1", line: 0 });
  });

  test("the same distance changes nothing", () => {
    const { editor, done } = typing("left", "600");
    editor.applySize();
    expect(done()).toBe(0);
  });

  test("the same distance as it reads changes nothing either", () => {
    const { state } = typing("right", "400", withStep(rectangle, "t1", [[4_000.4, 0], [4_000.4, 8_000]], TOP, BOTTOM));
    expect(state().mode).not.toHaveProperty("transaction");
    expect(state().mode).not.toHaveProperty("reason");
  });

  test("doesn't jump over a wall that stands free", () => {
    const { state } = typing("right", "700", withWall(divided, "p1", [6_000, 3_000], [6_000, 5_000], { kind: "partition", thickness: 70 }));
    expect(state().mode).toMatchObject({ reason: "No space: a wall is in the way" });
  });

  test("is dropped when its line is gone", () => {
    const { editor, state } = open(platform);
    editor.selectStep("t1", 2);
    editor.openStepSize({ side: "left", part: 0.5 });
    const points = [{ wall: TOP, distance: 4_000 }, { wall: BOTTOM, distance: 4_000 }];
    const commands = [call("delete-steps", { steps: ["t1"] }), call("add-step", { points, newStep: "t1" })];
    const answer = editor.letAssistant(() => editor.session.run({ commands, origin: { kind: "user" } }), () => ({ floors: [], parts: [] }));
    expect(answer.status).toBe("accepted");
    expect(state().mode.kind).toBe("idle");
  });

  test.each(["", "abc", "-5", "99999", "1100"])("refuses “%s” with a reason", (text) => {
    const { editor, state, done } = typing("left", text);
    expect(state().mode).toMatchObject({ reason: expect.any(String) as string, preview: divided });
    editor.applySize();
    expect(done()).toBe(0);
    expect(state().mode.kind).toBe("step-size");
  });

  test("is tried again after an assistant's change, and dropped with its step", () => {
    const { editor, state } = typing("left", "250");
    editor.letAssistant(() => editor.session.run({ commands: [call("move-wall", { wall: RIGHT, distance: -1_000 })], origin: { kind: "user" } }), () => ({ floors: [], parts: [] }));
    expect(state().mode).toMatchObject({ kind: "step-size", text: "250" });
    editor.letAssistant(() => editor.session.run({ commands: [call("delete-steps", { steps: ["t1"] })], origin: { kind: "user" } }), () => ({ floors: [], parts: [] }));
    expect(state()).toMatchObject({ mode: { kind: "idle" }, step: undefined });
  });
});

describe("with another floor", () => {
  const two = () => {
    const editor = new Editor(new Session(homeWith([rectangle, divided])));
    editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
    return editor;
  };

  test("nothing is attracted to its steps", () => {
    const editor = two();
    editor.toggleDrawingStep();
    editor.aimStep({ x: 4_040, y: 3_000 });
    expect((editor.getState().mode as DrawingStep).aim?.place).toEqual({ x: 4_040, y: 3_000 });
    editor.showFloor("s2");
    editor.aimStep({ x: 4_040, y: 3_000 });
    expect((editor.getState().mode as DrawingStep).aim?.place).toMatchObject({ step: "t1" });
  });

  test("going there lets go of the selected step and level", () => {
    const editor = two();
    editor.showFloor("s2");
    for (const select of [() => editor.selectStep("t1", 0), () => editor.openLevel({ x: 1_000, y: 1_000 })]) {
      editor.showFloor("s2");
      select();
      editor.showFloor("s1");
      expect(editor.getState()).toMatchObject({ step: undefined, level: undefined, panel: undefined });
    }
  });
});
