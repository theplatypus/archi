import { describe, expect, test } from "vitest";
import { type Opening, type Plan } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { LEFT, TOP, rectangle, withLock, withOpening, OneFloor } from "../core/build";

function open(plan: Plan) {
  const editor = new Editor(new OneFloor(plan));
  editor.selectOpening("o");
  editor.toggleSettings();
  return editor;
}
const of = (plan: Plan): Opening => {
  const opening = plan.openings.get("o");
  if (!opening) throw new Error("It is gone.");
  return opening;
};
const now = (editor: Editor) => of(editor.getState().plan);
const shown = (editor: Editor) => of(shownPlan(editor.getState()));
const steps = (editor: Editor) => editor.session.history.done.length;
const escape = (editor: Editor) => press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });

const door = withOpening(rectangle, "o", TOP, 3_000, "door");
const window = withOpening(rectangle, "o", TOP, 3_000);

describe("the type of a door", () => {
  test("changes its usual width with it, around its middle, as one step", () => {
    const editor = open(door);
    editor.setOpeningType("double");
    expect(now(editor)).toMatchObject({ type: "double", width: 1_400, at: 3_000 });
    expect(steps(editor)).toBe(1);
    editor.setOpeningType("sliding");
    expect(now(editor)).toMatchObject({ type: "sliding", width: 900, at: 3_000 });
    editor.undo();
    editor.undo();
    expect(editor.getState().plan).toBe(door);
    expect(editor.getState()).toMatchObject({ opening: "o", panel: "settings" });
  });

  test("keeps a width that was changed, or that has no space to grow", () => {
    const changed = open(withOpening(rectangle, "o", TOP, 3_000, "door", 800));
    changed.setOpeningType("double");
    expect(now(changed)).toMatchObject({ type: "double", width: 800 });
    const tight = open(withOpening(rectangle, "o", TOP, 500, "door"));
    tight.setOpeningType("double");
    expect(now(tight)).toMatchObject({ type: "double", width: 900, at: 500 });
  });

  test("the same type again is no step", () => {
    const editor = open(door);
    editor.setOpeningType("single");
    expect(steps(editor)).toBe(0);
  });
});

describe("the two buttons of a door", () => {
  test("flip its hinges and its side, one step each", () => {
    const editor = open(door);
    editor.flipHinges();
    expect(now(editor)).toMatchObject({ hinges: "end", opensTo: "right" });
    editor.flipSide();
    expect(now(editor)).toMatchObject({ hinges: "end", opensTo: "left" });
    editor.flipHinges();
    editor.flipSide();
    expect(now(editor)).toEqual(of(door));
    expect(steps(editor)).toBe(4);
  });

  test("the hinges are found again after a double door", () => {
    const editor = open(door);
    editor.flipHinges();
    editor.setOpeningType("double");
    editor.setOpeningType("single");
    expect(now(editor)).toMatchObject({ type: "single", hinges: "end", width: 900 });
  });

  test("do nothing for a plain opening, or without a selected one", () => {
    for (const editor of [open(withOpening(rectangle, "o", TOP, 3_000, "plain")), new Editor(new OneFloor(door))]) {
      editor.flipHinges();
      editor.flipSide();
      editor.setOpeningType("double");
      editor.setAlsoTilts(true);
      expect(steps(editor)).toBe(0);
      expect(editor.getState().refused).toBeUndefined();
    }
  });

  test("keep a possible value that is being typed", () => {
    const editor = open(door);
    editor.typeSetting("height", "220");
    editor.flipHinges();
    expect(now(editor)).toMatchObject({ height: 2_200, hinges: "end" });
  });
});

describe("how a window opens", () => {
  const was = of(window);

  test("each type is one step, and changes nothing else", () => {
    for (const type of ["single", "sliding", "tilting", "fixed"] as const) {
      const editor = open(window);
      editor.setOpeningType(type);
      expect(now(editor)).toEqual({ ...was, type });
      expect(steps(editor)).toBe(1);
      editor.undo();
      expect(editor.getState().plan).toBe(window);
      expect(editor.getState()).toMatchObject({ opening: "o", panel: "settings" });
    }
    const editor = open(window);
    editor.setOpeningType("double");
    expect(steps(editor)).toBe(0);
  });

  test("flips and tilts only what its type uses, one step each", () => {
    const uses = { single: [1, 1, 1], double: [0, 1, 1], sliding: [1, 1, 0], tilting: [0, 1, 0], fixed: [0, 0, 0] } as const;
    for (const [type, [hinges, side, tilts]] of Object.entries(uses)) {
      const from: Plan = { ...window, openings: new Map([["o", { ...was, type } as Opening]]) };
      const other = { hinges: "end", opensTo: "left", alsoTilts: true };
      for (const [does, change, key] of [
        [hinges, (editor: Editor) => editor.flipHinges(), "hinges"],
        [side, (editor: Editor) => editor.flipSide(), "opensTo"],
        [tilts, (editor: Editor) => editor.setAlsoTilts(true), "alsoTilts"],
      ] as const) {
        const editor = open(from);
        change(editor);
        expect(now(editor), `${type}, ${key}`).toEqual(does ? { ...of(from), [key]: other[key] } : of(from));
        expect(steps(editor)).toBe(does);
        expect(editor.getState().refused).toBeUndefined();
        if (does) editor.undo();
        expect(editor.getState().plan).toBe(from);
      }
    }
  });

  test("its hinges, side and tilting are found again after a fixed one", () => {
    const editor = open(window);
    editor.setOpeningType("single");
    editor.flipHinges();
    editor.flipSide();
    editor.setAlsoTilts(true);
    const chosen = now(editor);
    expect(chosen).toMatchObject({ type: "single", hinges: "end", opensTo: "left", alsoTilts: true });
    editor.setOpeningType("fixed");
    editor.setOpeningType("single");
    expect(now(editor)).toEqual(chosen);
    editor.setAlsoTilts(false);
    expect(now(editor)).toEqual({ ...chosen, alsoTilts: false });
  });

  test("keeps a possible value that is being typed", () => {
    const editor = open(window);
    editor.typeSetting("width", "140");
    editor.setOpeningType("sliding");
    expect(now(editor)).toMatchObject({ width: 1_400, type: "sliding" });
  });
});

describe("typing a setting", () => {
  test.each([
    ["width", "140", { width: 1_400, at: 3_000 }],
    ["height", "135,5", { height: 1_355 }],
    ["aboveFloor", "0", { bottom: 0 }],
  ] as const)("%s shows on the plan, and applying it is one step", (setting, text, expected) => {
    const editor = open(window);
    editor.typeSetting(setting, text);
    expect(shown(editor)).toMatchObject(expected);
    expect(editor.getState().plan).toBe(window);
    editor.applySetting();
    expect(now(editor)).toEqual({ ...of(window), ...expected });
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: "settings", opening: "o" });
    expect(steps(editor)).toBe(1);
    editor.undo();
    expect(editor.getState().plan).toBe(window);
  });

  test.each([
    ["width", "", "Enter a length in centimetres"],
    ["width", "29", "From 30 to 1\u202f000 cm"],
    ["width", "601", "No space. At most 600 cm"],
    ["height", "x", "Enter a length in centimetres"],
    ["height", "29,9", "From 30 to 1\u202f000 cm"],
    ["height", "1000.1", "From 30 to 1\u202f000 cm"],
    ["aboveFloor", "-1", "Enter a length in centimetres"],
    ["aboveFloor", "1001", "From 0 to 1\u202f000 cm"],
  ] as const)("%s %j says why, stays on Enter, and is dropped when doing something else", (setting, text, reason) => {
    const editor = open(window);
    editor.typeSetting(setting, text);
    editor.applySetting();
    expect(editor.getState().mode).toMatchObject({ kind: "opening-setting", setting, text, reason });
    expect(shownPlan(editor.getState())).toBe(window);
    editor.finishTyping();
    expect(editor.getState()).toMatchObject({ plan: window, mode: { kind: "idle" } });
    expect(steps(editor)).toBe(0);
  });

  test("a possible value is kept when doing something else, and Escape drops it, then closes the panel", () => {
    const editor = open(window);
    editor.typeSetting("height", "100");
    editor.finishTyping();
    expect(now(editor).height).toBe(1_000);
    editor.typeSetting("height", "110");
    escape(editor);
    expect(now(editor).height).toBe(1_000);
    expect(editor.getState().panel).toBe("settings");
    escape(editor);
    expect(editor.getState()).toMatchObject({ panel: undefined, opening: "o" });
  });

  test.each(["door", "plain"] as const)("a %s above the floor is put back on it", (kind) => {
    const standing = withOpening(rectangle, "o", TOP, 3_000, kind);
    const raised = { ...standing, openings: new Map([["o", { ...of(standing), bottom: 300 }]]) };
    const editor = open(raised);
    editor.typeSetting("aboveFloor", "0");
    editor.applySetting();
    expect(now(editor)).toEqual(of(standing));
    editor.undo();
    expect(editor.getState().plan).toBe(raised);
  });

  test("typing what is there already is no step, even with fractions", () => {
    const plan = withOpening(rectangle, "o", TOP, 3_000, "window", 1_200.3);
    const editor = open(plan);
    editor.typeSetting("width", "120");
    editor.applySetting();
    expect(editor.getState().plan).toBe(plan);
  });

  test("works in a locked wall", () => {
    const editor = open(withLock(window, TOP));
    editor.typeSetting("width", "140");
    editor.applySetting();
    expect(now(editor).width).toBe(1_400);
  });
});

describe("the settings panel", () => {
  test("follows the selection from a wall to an opening and back, and closes with nothing selected", () => {
    const editor = open(window);
    editor.select([LEFT]);
    expect(editor.getState().panel).toBe("settings");
    editor.selectOpening("o");
    expect(editor.getState().panel).toBe("settings");
    editor.select([]);
    expect(editor.getState().panel).toBeUndefined();
  });

  test("closes when the opening is deleted or a tool is taken", () => {
    for (const leave of [(editor: Editor) => editor.deleteOpening(), (editor: Editor) => editor.togglePlacing("door"), (editor: Editor) => editor.toggleDrawing("wall")]) {
      const editor = open(window);
      leave(editor);
      expect(editor.getState().panel).toBeUndefined();
    }
  });
});
