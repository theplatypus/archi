import { describe, expect, test } from "vitest";
import { type Face, type Plan, computed, formatLength, readLength } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { RIGHT, TOP, rectangle, withCorner, withLock, OneFloor } from "../core/build";

function open(plan: Plan = rectangle, pick: (face: Face) => boolean = (face) => face.wall === TOP) {
  const editor = new Editor(new OneFloor(plan));
  const face = computed(plan).rooms[0]?.faces.find(pick);
  if (!face) throw new Error("No such face.");
  editor.openSize(face, { x: 0, y: 0 });
  return editor;
}

const field = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "sizing") throw new Error("The field is closed.");
  return mode;
};
const right = (editor: Editor) => shownPlan(editor.getState()).corners.get("c2")?.x;

describe("lengths as text", () => {
  test.each([
    ["1000", 10_000],
    ["1 250,5", 12_505],
    ["1\u202f250.5", 12_505],
    [" 85. ", 850],
    [",5", 5],
    ["12.34", 123],
    ["0", 0],
    ["", undefined],
    [".", undefined],
    ["-5", undefined],
    ["1,250.5", undefined],
    ["8 m", undefined],
    ["1e3", undefined],
  ])("%j", (text, length) => {
    expect(readLength(text)).toBe(length);
  });

  test("whole centimetres on the plan", () => {
    expect([formatLength(10_604), formatLength(100_000), formatLength(79)]).toEqual(["1\u202f060", "10\u202f000", "8"]);
  });
});

describe("typing a size", () => {
  test("it opens on the current length, to the millimetre, with the right side moving", () => {
    expect(field(open())).toMatchObject({ text: "1000", moves: "to", keepAngles: true });
    expect(field(open(withCorner(rectangle, "c2", 10_004, 0))).text).toBe("1000.4");
    expect(open().getState().selection).toEqual([TOP]);
  });

  test("the plan follows each change, and applying is one step", () => {
    const editor = open();
    for (const text of ["8", "85", "850"]) editor.typeSize({ text });
    expect(right(editor)).toBe(8_500);
    expect(editor.session.revision).toBe(0);
    editor.typeSize({ moves: "both" });
    expect(right(editor)).toBe(9_250);
    editor.typeSize({ moves: "to", keepAngles: false });
    expect(shownPlan(editor.getState()).corners.get("c3")?.x).toBe(10_000);
    editor.typeSize({ keepAngles: true });
    editor.applySize();
    expect(editor.getState().mode.kind).toBe("idle");
    expect(editor.getState().plan.corners.get("c3")?.x).toBe(8_500);
    expect(editor.session.history.done.map((step) => step.label)).toEqual(["Set size"]);
  });

  test.each([
    ["", "Enter a length in centimetres"],
    ["0", "Enter a length in centimetres"],
    ["10000.1", "The longest size is 10\u202f000 cm"],
    ["5", "Too short"],
  ])("%j keeps the plan, says why and can't be applied", (text, reason) => {
    const editor = open();
    editor.typeSize({ text: "850" });
    editor.typeSize({ text });
    expect(field(editor).reason).toBe(reason);
    expect(shownPlan(editor.getState())).toBe(rectangle);
    editor.applySize();
    expect(field(editor).text).toBe(text);
    expect(editor.session.history.done).toEqual([]);
    editor.typeSize({ text: "900" });
    expect(field(editor).reason).toBeUndefined();
  });

  test("a locked wall is in the way on one side, not on the other", () => {
    const editor = open(withLock(rectangle, RIGHT));
    editor.typeSize({ text: "900" });
    expect(field(editor).reason).toBe("Locked wall");
    editor.typeSize({ moves: "from" });
    expect(field(editor).reason).toBeUndefined();
  });

  test("Escape closes the field and keeps the plan and the selection", () => {
    const editor = open();
    editor.typeSize({ text: "850" });
    press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });
    expect(shownPlan(editor.getState())).toBe(rectangle);
    expect(editor.getState().selection).toEqual([TOP]);
    expect(editor.session.history.done).toEqual([]);
  });

  test("opening and applying without a change moves nothing, even with fractions", () => {
    const uneven = withCorner(rectangle, "c2", 10_000.3, 0);
    const editor = open(uneven);
    editor.typeSize({ text: "1000" });
    editor.applySize();
    expect(editor.getState().plan).toBe(uneven);
  });
});
