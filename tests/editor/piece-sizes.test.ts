// Stretching a piece by its sides, and typing its width, its depth or a distance on the plan. See contracts/editor.md of furniture.
import { describe, expect, test } from "vitest";
import { type Piece, type Plan, boxOf, wallUnder } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import type { PiecePart, PieceSide } from "../../src/editor/pieces";
import { Editor, isGesture, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { partitioned, pieceOf, rectangle, withPiece, OneFloor } from "../core/build";

function open(plan: Plan) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  editor.selectPieceAt(pieceOf(plan, "f1"));
  return editor;
}
const shown = (editor: Editor) => pieceOf(shownPlan(editor.getState()), "f1");
const now = (editor: Editor) => pieceOf(editor.getState().plan, "f1");
const reason = (editor: Editor) => {
  const { mode } = editor.getState();
  return "reason" in mode ? mode.reason : undefined;
};
const steps = (editor: Editor) => editor.session.history.done.map(({ label }) => label);
const escape = (editor: Editor) => press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });
const place = ({ x, y, width, depth }: Piece) => ({ x, y, width, depth });
/** A wardrobe of 150 by 60 cm in the middle of the room. */
const free = withPiece(rectangle, "f1", 5_000, 4_000);

describe("a handle on a side", () => {
  const hold = (editor: Editor, side: PieceSide, x: number, y: number) => {
    editor.grab({ kind: `${side}-side`, id: "f1" }, { x, y });
    return (toX: number, toY: number) => {
      editor.dragTo({ x: toX, y: toY });
      return place(shown(editor));
    };
  };

  test.each([
    ["left", [4_250, 4_000], [4_000, 4_900], { x: 4_875, y: 4_000, width: 1_750, depth: 600 }],
    ["right", [5_750, 4_000], [6_000, 3_000], { x: 5_125, y: 4_000, width: 1_750, depth: 600 }],
    ["back", [5_000, 3_700], [5_500, 3_600], { x: 5_000, y: 3_950, width: 1_500, depth: 700 }],
    ["front", [5_000, 4_300], [4_000, 4_200], { x: 5_000, y: 3_950, width: 1_500, depth: 500 }],
  ] as const)("on the %s moves that side, and the opposite one stays", (side, [fromX, fromY], [toX, toY], expected) => {
    const editor = open(free);
    expect(hold(editor, side, fromX, fromY)(toX, toY)).toEqual(expected);
    expect(isGesture(editor.getState().mode)).toBe(true);
    expect(editor.getState().plan).toBe(free);
    editor.drop();
    expect(place(now(editor))).toEqual(expected);
    expect(steps(editor)).toEqual(["Resize piece"]);
    expect(editor.getState().piece).toBe("f1");
    editor.undo();
    expect(editor.getState().plan).toBe(free);
  });

  test("keeps its distance to the pointer that holds it, and gives whole centimetres", () => {
    const editor = open(free);
    const to = hold(editor, "right", 5_760, 4_000);
    expect(to(5_760, 4_000).width).toBe(1_500);
    expect(to(5_803, 4_000).width).toBe(1_540);
  });

  test("follows the directions of a turned piece", () => {
    const turned = withPiece(rectangle, "f1", 5_000, 4_000, { angle: 30 });
    const editor = open(turned);
    const before = boxOf(now(editor));
    const [across, down] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const after = hold(editor, "right", 5_000, 4_000)(5_000 + 400 * across, 4_000 + 400 * down);
    expect(after.width).toBe(1_900);
    const box = boxOf(shown(editor));
    for (const i of [0, 3] as const) {
      expect(box[i].x).toBeCloseTo(before[i].x, 4);
      expect(box[i].y).toBeCloseTo(before[i].y, 4);
    }
  });

  test("stops at 10 cm and at 10 m", () => {
    const editor = open(free);
    const to = hold(editor, "right", 5_750, 4_000);
    expect(to(-9_000, 4_000)).toMatchObject({ width: 100, x: 4_300 });
    const outside = open(withPiece(rectangle, "f1", 20_000, 4_000));
    expect(hold(outside, "right", 20_750, 4_000)(90_000, 4_000).width).toBe(10_000);
    expect(reason(outside)).toBeUndefined();
  });

  test("stops right at a wall and says why, however far the pointer is, and goes on when it comes back", () => {
    const editor = open(withPiece(rectangle, "f1", 8_503, 4_000));
    const to = hold(editor, "right", 9_253, 4_000);
    for (const x of [10_010, 10_300, 60_000]) {
      const { width } = to(x, 4_000);
      // To the millimetre, not to a whole centimetre.
      expect(width).toBe(10_000 - 7_753);
      expect(reason(editor)).toBe("A wall is in the way");
      expect(wallUnder(shownPlan(editor.getState()), shown(editor))).toBeUndefined();
    }
    expect(to(9_353, 4_000).width).toBe(1_600);
    expect(reason(editor)).toBeUndefined();
  });

  test("against a wall, a piece never gets smaller than it was", () => {
    // Its right side is at the wall, and its width isn't in whole millimetres.
    const editor = open(withPiece(rectangle, "f1", 10_000 - 750.1, 4_000, { width: 1_500.2 }));
    expect(hold(editor, "right", 10_000, 4_000)(10_500, 4_000)).toMatchObject({ width: 1_500.2 });
    expect(reason(editor)).toBe("A wall is in the way");
  });

  test("Escape or coming back adds no step, and neither does a piece that is gone", () => {
    const editor = open(free);
    hold(editor, "left", 4_250, 4_000)(3_000, 4_000);
    escape(editor);
    expect(shownPlan(editor.getState())).toBe(free);
    const to = hold(editor, "left", 4_250, 4_000);
    to(3_000, 4_000);
    to(4_250, 4_000);
    editor.drop();
    expect(steps(editor)).toEqual([]);
    editor.deletePiece();
    editor.grab({ kind: "left-side", id: "f1" }, { x: 0, y: 0 });
    expect(editor.getState().mode.kind).toBe("idle");
  });
});

describe("a size that is typed on the plan", () => {
  const openPart = (plan: Plan, part: PiecePart) => {
    const editor = open(plan);
    editor.openPieceSize(part);
    return editor;
  };
  const text = (editor: Editor) => {
    const { mode } = editor.getState();
    return mode.kind === "piece-size" ? mode.text : undefined;
  };

  test.each([
    ["width", "150"],
    ["depth", "60"],
    ["left", "425"],
    ["right", "425"],
    ["back", "370"],
    ["front", "370"],
  ] as const)("the %s starts with what it is, and applying that is no step", (part, expected) => {
    const editor = openPart(free, part);
    expect(text(editor)).toBe(expected);
    editor.typePieceSize(expected);
    editor.applySize();
    expect(editor.getState().mode.kind).toBe("idle");
    expect(steps(editor)).toEqual([]);
  });

  test("a width keeps the middle, and shows while it is typed", () => {
    const editor = openPart(free, "width");
    editor.typePieceSize("200");
    expect(place(shown(editor))).toEqual({ x: 5_000, y: 4_000, width: 2_000, depth: 600 });
    expect(editor.getState().plan).toBe(free);
    editor.applySize();
    expect(now(editor).width).toBe(2_000);
    expect(steps(editor)).toHaveLength(1);
    expect(editor.getState().piece).toBe("f1");
  });

  test("a depth keeps the back against its wall, and otherwise the middle", () => {
    const against = openPart(withPiece(rectangle, "f1", 5_000, 300), "depth");
    against.typePieceSize("80");
    expect(place(shown(against))).toEqual({ x: 5_000, y: 400, width: 1_500, depth: 800 });
    const away = openPart(free, "depth");
    away.typePieceSize("80");
    expect(place(shown(away))).toEqual({ x: 5_000, y: 4_000, width: 1_500, depth: 800 });
  });

  test.each([
    ["left", { x: 1_250, y: 4_000 }],
    ["right", { x: 8_750, y: 4_000 }],
    ["back", { x: 5_000, y: 800 }],
    ["front", { x: 5_000, y: 7_200 }],
  ] as const)("50 for the distance on its %s puts it exactly there, in its size", (part, expected) => {
    const editor = openPart(free, part);
    editor.typePieceSize("50");
    editor.applySize();
    expect(now(editor)).toEqual({ ...pieceOf(free, "f1"), ...expected });
    expect(steps(editor)).toEqual(["Move piece"]);
  });

  test("a distance of 0 puts it against the wall, also for a turned piece", () => {
    const editor = openPart(withPiece(rectangle, "f1", 5_000, 4_000, { angle: 90 }), "back");
    editor.typePieceSize("0");
    expect(reason(editor)).toBeUndefined();
    expect(place(shown(editor))).toMatchObject({ x: 9_700, y: 4_000 });
  });

  test("a longer distance than there is space is refused, even if the piece would fit past the wall", () => {
    const editor = openPart(withPiece(partitioned(4_000), "f1", 2_000, 4_000), "left");
    for (const far of ["260", "500", "5000", "99999999999"]) {
      editor.typePieceSize(far);
      expect(reason(editor), far).toBe("No space: a wall is in the way");
      expect(shownPlan(editor.getState())).toBe(editor.getState().plan);
      editor.applySize();
      expect(editor.getState().mode.kind).toBe("piece-size");
    }
    // Up to the partition.
    editor.typePieceSize("246,5");
    expect(reason(editor)).toBeUndefined();
    expect(shown(editor).x).toBe(3_215);
  });

  test("typing the same distance again moves nothing, not even by a fraction", () => {
    const plan = withPiece(rectangle, "f1", 5_000.4, 4_000);
    const editor = open(plan);
    editor.openPieceSize("right");
    editor.typePieceSize("400");
    editor.typePieceSize("425");
    expect(shown(editor)).toEqual(pieceOf(plan, "f1"));
    editor.applySize();
    expect(steps(editor)).toEqual([]);
  });

  test("commas, points and spaces are understood, and it is accepted to the millimetre", () => {
    const editor = openPart(free, "width");
    for (const typed of ["123,4", "123.4", " 1 23.4 "]) {
      editor.typePieceSize(typed);
      expect(shown(editor).width).toBe(1_234);
    }
  });

  test("what isn't a length or out of range is refused with its reason", () => {
    const editor = openPart(free, "width");
    for (const [typed, why] of [
      ["", "Enter a length in centimetres"],
      ["abc", "Enter a length in centimetres"],
      ["-5", "Enter a length in centimetres"],
      ["9,9", "From 10 to 1\u202f000 cm"],
      ["1000,1", "From 10 to 1\u202f000 cm"],
      ["950", undefined],
      ["1000", undefined],
    ] as const) {
      editor.typePieceSize(typed);
      expect(reason(editor), typed).toBe(why);
    }
    const tight = openPart(withPiece(rectangle, "f1", 750, 4_000), "width");
    tight.typePieceSize("200");
    expect(reason(tight)).toBe("No space: a wall is in the way");
    expect(shownPlan(tight.getState())).toBe(tight.getState().plan);
  });

  test("nothing opens where there is no wall ahead, or without a piece", () => {
    const outside = open(withPiece(rectangle, "f1", 20_000, 4_000));
    outside.openPieceSize("right");
    expect(outside.getState().mode.kind).toBe("idle");
    const none = open(free);
    none.select([]);
    none.openPieceSize("width");
    expect(none.getState().mode.kind).toBe("idle");
  });

  test("Escape drops it", () => {
    const editor = openPart(free, "width");
    editor.typePieceSize("200");
    escape(editor);
    expect(shownPlan(editor.getState())).toBe(free);
    expect(steps(editor)).toEqual([]);
    expect(editor.getState().piece).toBe("f1");
  });
});
