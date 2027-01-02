// The settings of a piece of furniture: its name, sizes, heights and angle, typed or picked among the usual sizes.
import { describe, expect, test } from "vitest";
import { type Piece, type Plan, Session, call, coveringsIn } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import type { PieceSetting } from "../../src/editor/pieces";
import { Editor, shownPlan } from "../../src/editor/store";
import { TOP, pieceOf, rectangle, withOpening, withPiece, OneFloor } from "../core/build";

function open(plan: Plan) {
  const editor = new Editor(new OneFloor(plan));
  editor.selectPieceAt(pieceOf(plan, "f1"));
  editor.toggleSettings();
  return editor;
}
const shown = (editor: Editor) => pieceOf(shownPlan(editor.getState()), "f1");
const now = (editor: Editor) => pieceOf(editor.getState().plan, "f1");
const reason = (editor: Editor) => {
  const { mode } = editor.getState();
  return "reason" in mode ? mode.reason : undefined;
};
const steps = (editor: Editor) => editor.session.history.done.map(({ label }) => label);
const free = withPiece(rectangle, "f1", 5_000, 4_000);
const was = pieceOf(free, "f1");

describe("typing", () => {
  test.each([
    ["width", "123,4", { width: 1_234 }],
    ["depth", "70", { depth: 700 }],
    ["height", "215", { height: 2_150 }],
    ["height", "1", { height: 10 }],
    ["aboveFloor", "145", { aboveFloor: 1_450 }],
    ["angle", "12,5", { angle: 12.5 }],
    ["angle", "359.9", { angle: 359.9 }],
    ["name", "  Grandma's  ", { name: "Grandma's" }],
  ] as const satisfies readonly (readonly [PieceSetting, string, Partial<Piece>])[])("the %s as %s shows at once, and is one step", (setting, text, change) => {
    const editor = open(free);
    editor.typePieceSetting(setting, text);
    expect(reason(editor)).toBeUndefined();
    expect(shown(editor)).toEqual({ ...was, ...change });
    expect(editor.getState().plan).toBe(free);
    editor.applySetting();
    expect(now(editor)).toEqual({ ...was, ...change });
    expect(steps(editor)).toEqual([setting === "angle" ? "Turn piece" : "Change piece"]);
    expect(editor.getState()).toMatchObject({ piece: "f1", panel: "settings" });
    editor.undo();
    expect(editor.getState().plan).toBe(free);
  });

  test.each([
    ["width", "150"],
    ["depth", "60"],
    ["height", "200"],
    ["aboveFloor", "0"],
    ["angle", "0"],
    ["name", " "],
  ] as const)("the %s that it has already is no step", (setting, text) => {
    const editor = open(free);
    editor.typePieceSetting(setting, text);
    editor.applySetting();
    expect(steps(editor)).toEqual([]);
    expect(editor.getState().mode.kind).toBe("idle");
  });

  test("a fraction that the field can't show isn't lost by leaving it as it is", () => {
    const plan = withPiece(rectangle, "f1", 5_000, 4_000, { angle: 33.333, width: 1_234.4 });
    const editor = open(plan);
    for (const [setting, text] of [["angle", "33.3"], ["width", "123.4"]] as const) {
      editor.typePieceSetting(setting, text);
      editor.applySetting();
    }
    expect(editor.getState().plan).toBe(plan);
  });

  test("the same name again is no step", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000, { name: "Blue" }));
    editor.typePieceSetting("name", "  Blue ");
    editor.applySetting();
    expect(steps(editor)).toEqual([]);
    expect(editor.getState().mode.kind).toBe("idle");
  });

  test("an empty name brings back that of its kind", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000, { name: "Blue" }));
    editor.typePieceSetting("name", "");
    editor.applySetting();
    expect(now(editor)).not.toHaveProperty("name");
    expect(steps(editor)).toHaveLength(1);
  });

  const [LENGTH, ANGLE] = ["Enter a length in centimetres", "Enter an angle in degrees"];
  test.each([
    ["width", "", LENGTH],
    ["width", "9", "From 10 to 1\u202f000 cm"],
    ["depth", "1001", "From 10 to 1\u202f000 cm"],
    ["height", "0,9", "From 1 to 1\u202f000 cm"],
    ["height", "1001", "From 1 to 1\u202f000 cm"],
    ["aboveFloor", "1001", "From 0 to 1\u202f000 cm"],
    ["aboveFloor", "-1", LENGTH],
    ["angle", "", ANGLE],
    ["angle", "a", ANGLE],
    ["angle", "360", "From 0 to 359.9°"],
  ] as const)("the %s can't be “%s”, and leaving the field drops it", (setting, text, why) => {
    const editor = open(free);
    editor.typePieceSetting(setting, text);
    expect(reason(editor)).toBe(why);
    expect(shownPlan(editor.getState())).toBe(free);
    editor.applySetting();
    expect(editor.getState().mode.kind).toBe("piece-setting");
    editor.finishTyping();
    expect(editor.getState().mode.kind).toBe("idle");
    expect(editor.getState().plan).toBe(free);
    expect(steps(editor)).toEqual([]);
  });

  test("a width, a depth or an angle that puts it in a wall is refused", () => {
    const corner = withPiece(rectangle, "f1", 750, 300);
    for (const [setting, text] of [["width", "160"], ["depth", "801"], ["angle", "45"]] as const) {
      const editor = open(corner);
      editor.typePieceSetting(setting, text);
      expect(reason(editor), setting).toBe("No space: a wall is in the way");
      expect(shownPlan(editor.getState())).toBe(corner);
    }
  });

  test("a depth keeps the back against its wall, and a width the middle", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 300));
    editor.typePieceSetting("depth", "80");
    expect(shown(editor)).toMatchObject({ x: 5_000, y: 400 });
    editor.typePieceSetting("width", "80");
    expect(shown(editor)).toMatchObject({ x: 5_000, y: 300, width: 800, depth: 600 });
  });

  test("leaving the field keeps what is possible, and Escape doesn't", () => {
    const editor = open(free);
    editor.typePieceSetting("height", "90");
    editor.finishTyping();
    expect(now(editor).height).toBe(900);
    editor.typePieceSetting("height", "80");
    press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });
    expect(now(editor).height).toBe(900);
    expect(editor.getState().panel).toBe("settings");
  });

  test("a height covers or frees a window while it is typed", () => {
    const plan = withPiece(withOpening(rectangle, "o", TOP, 5_000), "f1", 5_000, 300, { height: 900 });
    const editor = open(plan);
    const covers = () => coveringsIn(shownPlan(editor.getState())).length;
    // The window starts at 90 cm.
    expect(covers()).toBe(0);
    editor.typePieceSetting("height", "90,1");
    expect(covers()).toBe(1);
    editor.typePieceSetting("aboveFloor", "250");
    expect(covers()).toBe(0);
  });

  test("without a piece, nothing is typed", () => {
    const editor = open(free);
    editor.select([]);
    editor.typePieceSetting("width", "80");
    editor.setPieceSize([800, 600]);
    expect(editor.getState().mode.kind).toBe("idle");
    expect(steps(editor)).toEqual([]);
  });
});

describe("a usual size", () => {
  test("changes both sizes in one step, with the back or the middle in place", () => {
    const against = open(withPiece(rectangle, "f1", 5_000, 300));
    against.setPieceSize([800, 700]);
    expect(now(against)).toMatchObject({ x: 5_000, y: 350, width: 800, depth: 700 });
    expect(steps(against)).toEqual(["Change piece"]);
    const away = open(free);
    away.setPieceSize([800, 700]);
    expect(now(away)).toMatchObject({ x: 5_000, y: 4_000, width: 800, depth: 700 });
    away.setPieceSize([800, 700]);
    expect(steps(away)).toHaveLength(1);
  });

  test("without space, nothing changes and a label says why", () => {
    const plan = withPiece(rectangle, "f1", 750, 300);
    const editor = open(plan);
    editor.setPieceSize([2_000, 600]);
    expect(editor.getState().plan).toBe(plan);
    expect(editor.getState().refused?.reason).toBe("No space: a wall is in the way");
  });

  test("keeps what was being typed", () => {
    const editor = open(free);
    editor.typePieceSetting("height", "90");
    editor.setPieceSize([800, 600]);
    expect(now(editor)).toMatchObject({ height: 900, width: 800 });
    expect(steps(editor)).toHaveLength(2);
  });
});

describe("while an assistant changes the plan", () => {
  const ask = (editor: Editor, commands: Parameters<Session["run"]>[0]["commands"], gone: string[] = []) =>
    editor.letAssistant(() => editor.session.run({ commands, origin: { kind: "user" } }), () => ({ floors: [], parts: gone }));

  test("what is typed stays, and is checked on the new plan", () => {
    const editor = open(free);
    editor.typePieceSetting("height", "90");
    ask(editor, [call("set-piece", { piece: "f1", width: 800 })]);
    expect(shown(editor)).toMatchObject({ height: 900, width: 800 });
    editor.cancel();
    editor.openPieceSize("left");
    editor.typePieceSize("50");
    ask(editor, [call("set-piece", { piece: "f1", width: 1_000 })]);
    expect(shown(editor)).toMatchObject({ x: 1_000, width: 1_000 });
  });

  test("an untouched size follows the plan", () => {
    const editor = open(free);
    editor.openPieceSize("width");
    ask(editor, [call("set-piece", { piece: "f1", width: 800 })]);
    expect(editor.getState().mode).toMatchObject({ kind: "piece-size", text: "80" });
    editor.applySize();
    expect(now(editor).width).toBe(800);
  });

  test("typing ends when the piece is gone, even if another has its id", () => {
    for (const start of [(editor: Editor) => editor.typePieceSetting("height", "90"), (editor: Editor) => editor.openPieceSize("width")]) {
      const editor = open(free);
      start(editor);
      ask(editor, [call("delete-pieces", { pieces: ["f1"] })], ["f1"]);
      expect(editor.getState().mode.kind).toBe("idle");
      const again = open(free);
      start(again);
      ask(again, [call("set-piece", { piece: "f1", width: 800 })], ["f1"]);
      expect(again.getState().mode.kind).toBe("idle");
    }
  });
});
