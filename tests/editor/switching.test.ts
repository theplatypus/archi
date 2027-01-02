// Going from the plan to 3D and back. See "Changes between views" in data-model.md of the 3D view.
import { describe, expect, test } from "vitest";
import { type Home, Session, call, writeProject } from "../../src/core";
import type { Files } from "../../src/editor/files";
import { movedBy } from "../../src/editor/solid/viewpoint";
import { Editor, hasUnsavedChanges } from "../../src/editor/store";
import { BOTTOM, LEFT, TOP, homeWith, partitioned, rectangle, withLevels, withOpening, withPiece, withStep } from "../core/build";

const user = { kind: "user" } as const;
const SIZE = { width: 1_280, height: 800 };
const full = withPiece(withOpening(rectangle, "o1", TOP, 5_000), "f1", 5_000, 4_000);

function open(home: Home = homeWith([partitioned(), full], { ground: "s2" }), files?: Files) {
  const editor = new Editor(new Session(home), SIZE, files);
  const { getState: state } = editor;
  const outside = () => {
    const { outside: found } = state();
    if (!found) throw new Error("There is no viewpoint.");
    return found;
  };
  return { editor, state, outside, steps: () => editor.session.history.done.length, move: () => editor.lookFrom((from, box) => movedBy(from, { x: 40, y: 20 }, box)) };
}

describe("switching", () => {
  test("starts with the plan, and shows the whole home the first time", () => {
    const { editor, state, outside } = open();
    expect(state()).toMatchObject({ shows: "plan", outside: undefined });
    editor.showSolid();
    expect(state().shows).toBe("solid");
    expect(outside()).toMatchObject({ turn: 24, tilt: 48, fitted: true });
  });

  test("keeps the floor, what is selected, and the zoom and place of both, and is no step", () => {
    const { editor, state, outside, steps, move } = open();
    editor.look((view) => ({ ...view, scale: 0.05, x: 17 }));
    for (const [select, selected] of [
      [() => editor.select([TOP]), { selection: [TOP] }],
      [() => editor.selectOpening("o1"), { opening: "o1" }],
      [() => editor.selectPieceAt({ x: 5_000, y: 4_000 }), { piece: "f1" }],
    ] as const) {
      select();
      const { view } = state();
      editor.showSolid();
      expect(state()).toMatchObject({ floor: "s2", ...selected });
      move();
      const from = outside();
      editor.showPlan();
      expect(state()).toMatchObject({ shows: "plan", floor: "s2", ...selected });
      expect(state().view).toBe(view);
      editor.showSolid();
      expect(outside()).toEqual(from);
      editor.showPlan();
    }
    expect(steps()).toBe(0);
    expect(hasUnsavedChanges(state())).toBe(false);
  });

  test("ends what is unfinished, as Escape does", () => {
    const { editor, state, steps } = open();
    for (const begin of [
      () => editor.toggleDrawing("wall"),
      () => editor.toggleDrawingStep(),
      () => editor.togglePlacing("door"),
      () => editor.toggleFurnishing("sofa"),
      () => (editor.select([TOP]), editor.startSplitting()),
    ]) {
      begin();
      expect(state().mode.kind).not.toBe("idle");
      editor.showSolid();
      expect(state()).toMatchObject({ shows: "solid", mode: { kind: "idle" } });
      editor.showPlan();
    }
    expect(steps()).toBe(0);
  });

  test("keeps a setting that is being typed, if it is possible", () => {
    const { editor, state, steps } = open();
    editor.select([LEFT]);
    editor.typeThickness("20");
    editor.showSolid();
    expect(state().plan.walls.get(LEFT)?.thickness).toBe(200);
    expect(steps()).toBe(1);
    editor.typeThickness("2000000");
    editor.showPlan();
    editor.showSolid();
    expect(state().plan.walls.get(LEFT)?.thickness).toBe(200);
    expect(steps()).toBe(1);
  });

  test("a click on the view that is shown changes nothing", () => {
    const { editor, state, move } = open();
    editor.showSolid();
    move();
    const before = state();
    editor.showSolid();
    expect(state()).toBe(before);
  });
});

describe("what needs the plan", () => {
  test("leads back to it, ready to go on", () => {
    const { editor, state } = open();
    for (const [begin, kind] of [
      [() => editor.toggleDrawing("partition"), "drawing"],
      [() => editor.toggleDrawingStep(), "drawing-step"],
      [() => editor.togglePlacing("window"), "placing"],
      [() => editor.toggleFurnishing("sofa"), "furnishing"],
      [() => (editor.select([TOP]), editor.startSplitting()), "splitting"],
      [() => editor.openName({ x: 5_000, y: 4_000 }), "naming"],
    ] as const) {
      editor.showSolid();
      begin();
      expect(state(), kind).toMatchObject({ shows: "plan", mode: { kind } });
      editor.escape();
    }
  });

  test("everything that is typed in the settings stays in 3D, as do undo and deleting", () => {
    const { editor, state, steps } = open();
    editor.showSolid();
    editor.select([LEFT]);
    editor.typeThickness("20");
    editor.finishTyping();
    editor.selectOpening("o1");
    editor.typeSetting("aboveFloor", "50");
    editor.finishTyping();
    editor.selectPiece("f1");
    editor.typePieceSetting("height", "120");
    editor.finishTyping();
    editor.typeFloorSetting("ceiling", "300");
    editor.finishTyping();
    expect(steps()).toBe(4);
    expect(state()).toMatchObject({ shows: "solid", piece: "f1" });
    editor.deletePiece();
    expect(state().plan.pieces.size).toBe(0);
    for (let i = 0; i < 5; i++) editor.undo();
    expect(state().shows).toBe("solid");
    expect(hasUnsavedChanges(state())).toBe(false);
  });

  test("a step and a level stay selected", () => {
    const levels = withLevels(withStep(rectangle, "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [8_000, 4_000, 300]);
    const { editor, state } = open(homeWith([levels]));
    editor.openLevel({ x: 8_000, y: 4_000 });
    const { level } = state();
    expect(level).toBeDefined();
    editor.showSolid();
    expect(state().level).toEqual(level);
    editor.showPlan();
    expect(state().level).toEqual(level);
  });
});

describe("the viewpoint", () => {
  test("follows the size of the workspace until the user moves it", () => {
    const { editor, outside, move } = open();
    editor.showSolid();
    const { scale } = outside();
    editor.resize({ width: 800, height: 600 });
    expect(outside().scale).toBeLessThan(scale);
    editor.resize(SIZE);
    expect(outside().scale).toBeCloseTo(scale, 9);
    move();
    const moved = outside();
    editor.resize({ width: 800, height: 600 });
    expect(outside()).toEqual(moved);
  });

  test("follows a size that changed while the plan was shown", () => {
    const { editor, outside } = open();
    editor.showSolid();
    const { scale } = outside();
    editor.showPlan();
    editor.resize({ width: 800, height: 600 });
    editor.showSolid();
    expect(outside().scale).toBeLessThan(scale);
  });

  test("Fit shows the whole home again, and leaves the plan where it is", () => {
    const { editor, state, outside, move } = open();
    editor.showSolid();
    const first = outside();
    const { view } = state();
    move();
    expect(outside()).not.toEqual(first);
    editor.fit();
    expect(outside()).toEqual(first);
    expect(state().view).toBe(view);
  });

  test("is fitted again after starting again, and for another project", async () => {
    const text = writeProject(homeWith([partitioned(2_000)]));
    const files: Files = { choose: () => Promise.resolve({ file: { name: "House.archi" }, read: () => Promise.resolve(text) }), save: () => Promise.reject(new Error("Not here")) } as unknown as Files;
    const { editor, state, outside, move } = open(homeWith([rectangle]), files);
    for (const replace of [() => Promise.resolve(editor.startAgain("l-shape")), () => editor.open().then(() => editor.answer("discard")), () => editor.newProject().then(() => editor.answer("discard"))]) {
      editor.showSolid();
      move();
      expect(outside().fitted).toBe(false);
      await replace();
      expect(state().shows).toBe("solid");
      expect(outside().fitted).toBe(true);
    }
  });

  test("isn't a part of undo, which shows the floor that it concerns", () => {
    const { editor, state, outside, move } = open();
    editor.session.run({ commands: [call("set-thickness", { floor: "s1", wall: LEFT, thickness: 200 })], origin: user });
    editor.showFloor("s2");
    editor.showSolid();
    move();
    const moved = outside();
    editor.undo();
    expect(state()).toMatchObject({ shows: "solid", floor: "s1" });
    expect(outside()).toMatchObject({ turn: moved.turn, tilt: moved.tilt, scale: moved.scale, fitted: false });
  });
});

describe("going inside", () => {
  const IN_LEFT = { x: 2_000, y: 4_000 };
  const flat = () => homeWith([partitioned(), full], { ground: "s1" });
  /** Stands in the left room of the first floor. */
  const inside = (files?: Files) => {
    const opened = open(flat(), files);
    const { editor, state, move } = opened;
    editor.showSolid();
    move();
    const before = opened.outside();
    editor.toggleEntering();
    editor.aimInside(IN_LEFT);
    editor.goInside();
    expect(state()).toMatchObject({ mode: { kind: "idle" }, inside: { at: IN_LEFT, turn: before.turn, tilt: 4 } });
    return { ...opened, before };
  };

  test("waits for a place in a room, and only in 3D", () => {
    const { editor, state, steps } = open(flat());
    editor.toggleEntering();
    expect(state().mode.kind).toBe("idle");
    editor.showSolid();
    editor.toggleEntering();
    expect(state().mode).toEqual({ kind: "entering" });
    editor.aimInside(IN_LEFT);
    expect(state().mode).toEqual({ kind: "entering", at: IN_LEFT });
    for (const nowhere of [{ x: 4_000, y: 4_000 }, { x: -5_000, y: 0 }, undefined]) {
      editor.aimInside(nowhere);
      expect(state().mode).toEqual({ kind: "entering" });
      editor.goInside();
      expect(state()).toMatchObject({ mode: { kind: "entering" }, inside: undefined });
    }
    editor.toggleEntering();
    expect(state().mode.kind).toBe("idle");
    expect(steps()).toBe(0);
  });

  test("choosing ends with Escape, Fit, and the plan", () => {
    const { editor, state } = open(flat());
    for (const end of [() => editor.escape(), () => editor.fit(), () => editor.showPlan()]) {
      editor.showSolid();
      editor.toggleEntering();
      end();
      expect(state()).toMatchObject({ mode: { kind: "idle" }, inside: undefined });
    }
  });

  test("Escape and Go out lead back to the same view, and what is in progress or selected ends first or stays", () => {
    for (const leave of ["escape", "goOut"] as const) {
      const { editor, state, outside, before } = inside();
      editor.walk(500, 0);
      editor.select([LEFT]);
      editor.typeThickness("20");
      editor.escape();
      expect(state().inside).toBeDefined();
      editor[leave]();
      expect(state()).toMatchObject({ shows: "solid", inside: undefined, selection: [LEFT] });
      expect(outside()).toEqual(before);
    }
  });

  test("Fit shows the whole home", () => {
    const { editor, state, outside } = inside();
    editor.fit();
    expect(state().inside).toBeUndefined();
    expect(outside().fitted).toBe(true);
  });

  test("the plan, another floor and another project end it", async () => {
    for (const end of [(editor: Editor) => editor.showPlan(), (editor: Editor) => editor.showFloor("s2"), (editor: Editor) => editor.startAgain("l-shape"), (editor: Editor) => editor.toggleDrawing("wall")]) {
      const { editor, state } = inside();
      end(editor);
      expect(state().inside).toBeUndefined();
      editor.escape();
      editor.showSolid();
      expect(state().inside).toBeUndefined();
    }
    const { editor, state } = inside();
    await editor.newProject();
    await editor.answer("discard");
    await expect.poll(() => state().inside).toBeUndefined();
  });

  test("a wall where the user stands, and a room that is gone, end it. Other changes don't", () => {
    const run = (editor: Editor, ...commands: Parameters<typeof call>[]) => expect(editor.session.run({ commands: commands.map(([name, input]) => call(name, input as never)), origin: user }).status).toBe("accepted");
    const other = inside();
    run(other.editor, ["set-thickness", { floor: "s1", wall: "p", thickness: 200 }]);
    expect(other.state().inside).toBeDefined();
    other.editor.undo();
    expect(other.state().inside).toBeDefined();

    const walled = inside();
    run(walled.editor, ["add-wall", { floor: "s1", kind: "partition", from: { x: 2_000, y: 2_000 }, to: { x: 2_000, y: 6_000 } }]);
    expect(walled.state()).toMatchObject({ shows: "solid", inside: undefined });

    const gone = inside();
    run(gone.editor, ["set-locked", { floor: "s1", walls: [LEFT], locked: false }], ["delete-walls", { floor: "s1", walls: [LEFT] }]);
    expect(gone.state()).toMatchObject({ shows: "solid", inside: undefined });

    const both = inside();
    run(both.editor, ["delete-walls", { floor: "s1", walls: ["p"] }]);
    expect(both.state().inside).toBeDefined();
  });

  test("walking and looking around aren't steps", () => {
    const { editor, state, steps } = inside();
    editor.lookAround((now) => ({ ...now, turn: 90 }));
    editor.walk(1_000, 0);
    expect(state().inside?.at.x).toBeCloseTo(3_000);
    editor.walk(9_000, 0);
    expect(state().inside?.at.x).toBeLessThan(3_800);
    const before = state();
    editor.walk(9_000, 0);
    expect(state()).toBe(before);
    expect(steps()).toBe(0);
    expect(hasUnsavedChanges(state())).toBe(false);
  });

  test("the viewpoint outside follows the size of the workspace meanwhile", () => {
    const { editor, state, outside } = open(flat());
    editor.showSolid();
    const { scale } = outside();
    editor.toggleEntering();
    editor.aimInside(IN_LEFT);
    editor.goInside();
    editor.resize({ width: 800, height: 600 });
    expect(state().inside).toBeDefined();
    editor.goOut();
    expect(outside().scale).toBeLessThan(scale);
  });
});

test("3D shows what is being typed, and the same parts again for what stays", () => {
  const { editor, state } = open();
  editor.showSolid();
  const before = editor.scene;
  expect(editor.scene).toBe(before);
  editor.selectPieceAt({ x: 5_000, y: 4_000 });
  editor.typePieceSetting("height", "100");
  expect(state().mode.kind).toBe("piece-setting");
  const piece = editor.scene.parts.find(({ key }) => key === "piece f1");
  expect(piece?.box.to[1]).toBeCloseTo(1_000);
  const was = new Set(before.parts);
  expect(editor.scene.parts.filter((part) => !was.has(part)).map(({ key }) => key)).toEqual(["piece f1"]);
  editor.escape();
  expect(editor.scene.parts.find(({ key }) => key === "piece f1")?.box.to[1]).toBeCloseTo(2_000, -3);
});

test("when 3D isn't possible, the plan is back with a sentence, and nothing is lost", () => {
  const { editor, state } = open();
  editor.select([TOP]);
  editor.showSolid();
  editor.giveUpSolid("No 3D here");
  expect(state()).toMatchObject({ shows: "plan", selection: [TOP], news: { message: "No 3D here" } });
  editor.showSolid();
  expect(state().shows).toBe("solid");
});
