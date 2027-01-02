import { describe, expect, test } from "vitest";
import { type Plan, edgesOf } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { reachOf, sizesSide } from "../../src/editor/openings";
import { Editor, shownPlan } from "../../src/editor/store";
import { BOTTOM, TOP, rectangle, withLock, withOpening, OneFloor } from "../core/build";

/** A window of 120 cm in the top wall, from 240 to 360 cm. */
const plan = withOpening(rectangle, "o", TOP, 3_000);

function open(part: "before" | "width" | "after", from: Plan = plan) {
  const editor = new Editor(new OneFloor(from));
  editor.selectOpening("o");
  editor.openOpeningSize(part, { x: 3_000, y: 0 });
  return editor;
}
const field = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "opening-size") throw new Error("The field is closed.");
  return mode;
};
const edges = (editor: Editor) => {
  const opening = shownPlan(editor.getState()).openings.get("o");
  if (!opening) throw new Error("It is gone.");
  const { from, to } = edgesOf(opening);
  return [from, to];
};
const key = (name: string) => ({ key: name, metaKey: false, ctrlKey: false, shiftKey: false });

describe("typing the width of an opening", () => {
  test("it opens on the current width, with both edges moving, and keeps the opening selected", () => {
    const editor = open("width");
    expect(field(editor)).toMatchObject({ text: "120", moves: "both" });
    expect(editor.getState()).toMatchObject({ opening: "o", selection: [] });
    expect(field(open("width", withOpening(rectangle, "o", TOP, 3_000, "window", 1_204))).text).toBe("120.4");
  });

  test.each([
    ["both", [2_300, 3_700]],
    ["start", [2_200, 3_600]],
    ["end", [2_400, 3_800]],
  ] as const)("the plan follows while typing, and with %s only that moves", (moves, expected) => {
    const editor = open("width");
    editor.typeOpeningSize({ moves });
    for (const text of ["1", "14", "140"]) editor.typeOpeningSize({ text });
    expect(edges(editor)).toEqual(expected);
    expect(editor.getState().plan).toBe(plan);
    editor.applySize();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, opening: "o" });
    expect(edges(editor)).toEqual(expected);
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(plan);
  });

  test("to the millimetre, with spaces, a comma or a point", () => {
    const editor = open("width");
    editor.typeOpeningSize({ text: "1 40,5", moves: "end" });
    expect(edges(editor)).toEqual([2_400, 3_805]);
    editor.typeOpeningSize({ text: "140.5" });
    expect(edges(editor)).toEqual([2_400, 3_805]);
  });

  test.each([
    ["", "both", "Enter a length in centimetres"],
    ["0", "both", "Enter a length in centimetres"],
    ["12 m", "both", "Enter a length in centimetres"],
    ["29.9", "both", "From 30 to 1\u202f000 cm"],
    ["1000.1", "end", "From 30 to 1\u202f000 cm"],
    ["600.1", "both", "No space. At most 600 cm"],
    ["361", "start", "No space. At most 360 cm"],
    ["761", "end", "No space. At most 760 cm"],
  ] as const)("%j with %s says why, keeps the plan and can't be applied", (text, moves, reason) => {
    const editor = open("width");
    editor.typeOpeningSize({ text: "140", moves });
    editor.typeOpeningSize({ text });
    expect(field(editor).reason).toBe(reason);
    expect(shownPlan(editor.getState())).toBe(plan);
    editor.applySize();
    expect(field(editor).text).toBe(text);
    expect(editor.session.history.done).toEqual([]);
    editor.typeOpeningSize({ text: "130" });
    expect(field(editor).reason).toBeUndefined();
  });

  test("the most it names is possible", () => {
    for (const [moves, text] of [["both", "600"], ["start", "360"], ["end", "760"]] as const) {
      const editor = open("width");
      editor.typeOpeningSize({ text, moves });
      expect(field(editor).reason).toBeUndefined();
    }
  });
});

describe("typing a distance", () => {
  test("moves the opening to exactly there, without changing its width", () => {
    const before = open("before");
    expect(field(before).text).toBe("240");
    before.typeOpeningSize({ text: "50" });
    expect(edges(before)).toEqual([500, 1_700]);
    const after = open("after");
    expect(field(after).text).toBe("640");
    after.typeOpeningSize({ text: "50,5" });
    expect(edges(after)).toEqual([8_295, 9_495]);
    after.applySize();
    expect(after.session.history.done).toHaveLength(1);
  });

  test("is to the next opening when there is one, and can be 0", () => {
    const editor = open("after", withOpening(plan, "n", TOP, 6_000, "door"));
    expect(field(editor).text).toBe("195");
    editor.typeOpeningSize({ text: "0" });
    expect(field(editor).reason).toBeUndefined();
    expect(edges(editor)).toEqual([4_350, 5_550]);
  });

  test("says how much there is when it doesn't fit", () => {
    const editor = open("before");
    editor.typeOpeningSize({ text: "880,1" });
    expect(field(editor).reason).toBe("No space. At most 880 cm");
    expect(shownPlan(editor.getState())).toBe(plan);
    editor.typeOpeningSize({ text: "880" });
    expect(edges(editor)).toEqual([8_800, 10_000]);
    editor.typeOpeningSize({ text: "" });
    expect(field(editor).reason).toBe("Enter a length in centimetres");
  });
});

test("applying without a change does nothing, even with fractions", () => {
  const uneven = withOpening(rectangle, "o", TOP, 3_000.3);
  for (const part of ["before", "width", "after"] as const) {
    const editor = open(part, uneven);
    editor.typeOpeningSize({ text: `${field(editor).text},0` });
    editor.applySize();
    expect(editor.getState().plan).toBe(uneven);
    expect(editor.getState().mode.kind).toBe("idle");
  }
});

test("Escape closes the field, and keeps the plan and the selected opening", () => {
  const editor = open("width");
  editor.typeOpeningSize({ text: "140" });
  press(editor, key("Escape"));
  expect(shownPlan(editor.getState())).toBe(plan);
  expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, opening: "o" });
});

test("a locked wall doesn't prevent it", () => {
  const editor = open("width", withLock(plan, TOP));
  editor.typeOpeningSize({ text: "140" });
  expect(field(editor).reason).toBeUndefined();
});

test("nothing opens without a selected opening", () => {
  const editor = new Editor(new OneFloor(plan));
  editor.openOpeningSize("width", { x: 0, y: 0 });
  expect(editor.getState().mode.kind).toBe("idle");
});

test("undo while typing drops the field", () => {
  const editor = new Editor(new OneFloor(withOpening(rectangle, "o", BOTTOM, 3_000)));
  editor.selectOpening("o");
  editor.openOpeningSize("before", { x: 0, y: 0 });
  editor.typeOpeningSize({ text: "100" });
  editor.applySize();
  editor.openOpeningSize("before", { x: 0, y: 0 });
  editor.undo();
  expect(editor.getState().mode.kind).toBe("idle");
});

describe("where an opening comes out, and where its sizes go", () => {
  const of = (kind: "door" | "window" | "plain", given: object = {}) => {
    const from = withOpening(rectangle, "o", TOP, 3_000, kind, 1_200);
    const opening = { ...from.openings.get("o"), ...given } as Parameters<typeof reachOf>[0];
    return [reachOf(opening), sizesSide(from, opening)];
  };

  test.each([
    ["one leaf", { type: "single" }, 1_200],
    ["one leaf that also tilts", { type: "single", alsoTilts: true }, 1_200],
    ["two leaves", { type: "double" }, 600],
    ["two leaves that also tilt", { type: "double", alsoTilts: true }, 600],
    ["two narrow leaves that also tilt", { type: "double", alsoTilts: true, width: 300 }, 150],
    ["a sliding one", { type: "sliding", alsoTilts: true }, 180],
    ["a tilting one", { type: "tilting" }, 150],
  ])("%s: on the other side", (_name, given, reach) => {
    expect(of("window", { ...given, opensTo: "right" })).toEqual([reach, "left"]);
    expect(of("window", { ...given, opensTo: "left" })).toEqual([reach, "right"]);
  });

  test("a fixed window and a plain opening: inside the room, whatever the window keeps for later", () => {
    for (const opensTo of ["left", "right"]) expect(of("window", { type: "fixed", opensTo, alsoTilts: true })).toEqual([0, "right"]);
    expect(of("plain")).toEqual([0, "right"]);
  });

  test("doors: as before", () => {
    expect(of("door")).toEqual([1_200, "left"]);
    expect(of("door", { type: "double" })).toEqual([600, "left"]);
    expect(of("door", { type: "sliding", opensTo: "left" })).toEqual([180, "right"]);
  });
});
