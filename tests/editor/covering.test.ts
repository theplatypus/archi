import { describe, expect, test } from "vitest";
import { type Opening, type Plan, call, coveringsIn } from "../../src/core";
import { coveringToTell } from "../../src/editor/covering";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { BOTTOM, TOP, partitioned, pieceOf, rectangle, withOpening, withPiece, withWall, OneFloor } from "../core/build";

/** Of 120 cm at 5 m along the top wall, from 70 cm above the floor. */
const windowed = (plan: Plan = rectangle, aboveFloor = 700): Plan => {
  const next = withOpening(plan, "o1", TOP, 5_000);
  return { ...next, openings: new Map(next.openings).set("o1", { ...next.openings.get("o1"), aboveFloor } as Opening) };
};
const cabinet = (plan: Plan, x = 2_000, y = 4_000, height = 900) => withPiece(plan, "f1", x, y, { kind: "base-cabinet", height });
const WHY = "The base cabinet is 90 cm high, the window starts at 70 cm";

function open(plan: Plan) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  return editor;
}
const marked = (editor: Editor) => coveringsIn(shownPlan(editor.getState())).map(({ piece, opening }) => `${piece} ${opening}`);
const told = (editor: Editor) => coveringToTell(editor.getState());

describe("a piece in front of a window", () => {
  test("dragged there, both are marked and the label says why, and away from it nothing is", () => {
    const editor = open(cabinet(windowed()));
    editor.grab({ kind: "piece", id: "f1" }, { x: 2_000, y: 4_000 });
    editor.dragTo({ x: 3_000, y: 300 });
    expect([marked(editor), told(editor)]).toEqual([[], undefined]);
    editor.dragTo({ x: 5_000, y: 300 });
    expect([marked(editor), told(editor)]).toEqual([["f1 o1"], WHY]);
    editor.dragTo({ x: 5_000, y: 2_000 });
    expect([marked(editor), told(editor)]).toEqual([[], undefined]);
    editor.dragTo({ x: 5_000, y: 300 });
    editor.drop();
    // The marks stay, and the label goes with the gesture.
    expect([marked(editor), told(editor)]).toEqual([["f1 o1"], undefined]);
    expect(pieceOf(editor.getState().plan, "f1")).toMatchObject({ x: 5_000, y: 300 });
  });

  test("that is moved along it still covers it, and the label still says so", () => {
    const editor = open(cabinet(windowed(), 5_000, 300));
    editor.grab({ kind: "piece", id: "f1" }, { x: 5_000, y: 300 });
    editor.dragTo({ x: 5_200, y: 300 });
    expect(told(editor)).toBe(WHY);
  });

  test("that is stretched still covers it, and the label still says so", () => {
    const editor = open(cabinet(windowed(), 5_000, 300));
    editor.grab({ kind: "front-side", id: "f1" }, { x: 5_000, y: 600 });
    editor.dragTo({ x: 5_000, y: 700 });
    expect([marked(editor), told(editor)]).toEqual([["f1 o1"], WHY]);
  });

  test("being placed", () => {
    const editor = open(windowed());
    editor.toggleFurnishing("base-cabinet");
    expect(told(editor)).toBeUndefined();
    editor.aimPiece({ x: 5_000, y: 300 });
    expect(marked(editor)).toHaveLength(1);
    expect(told(editor)).toBe(WHY);
    editor.placePiece();
    expect(editor.getState().plan.pieces.size).toBe(1);
  });

  test("not when it is low enough", () => {
    const editor = open(cabinet(windowed(), 2_000, 4_000, 700));
    editor.grab({ kind: "piece", id: "f1" }, { x: 2_000, y: 4_000 });
    editor.dragTo({ x: 5_000, y: 300 });
    expect([marked(editor), told(editor)]).toEqual([[], undefined]);
  });

  test("a reason that something is impossible comes first", () => {
    // Between two thick walls there is no space for it, and it stays under the window.
    const walls = withWall(withWall(windowed(), "a", [1_000, 4_000], [9_000, 4_000], { thickness: 1_000 }), "b", [1_000, 5_200], [9_000, 5_200], { thickness: 1_000 });
    const editor = open(withPiece(walls, "f1", 2_000, 2_000, { width: 1_000, depth: 1_000, height: 900 }));
    editor.grab({ kind: "piece", id: "f1" }, { x: 2_000, y: 2_000 });
    editor.dragTo({ x: 5_000, y: 500 });
    expect(told(editor)).toContain("the window starts at 70 cm");
    editor.dragTo({ x: 5_000, y: 4_600 });
    expect(editor.getState().mode).toMatchObject({ reason: "No space here for the wardrobe" });
    expect(marked(editor)).toEqual(["f1 o1"]);
    expect(told(editor)).toBeUndefined();
  });
});

describe("an opening behind a piece", () => {
  const furnished = cabinet(rectangle, 5_000, 300);

  test("being placed", () => {
    const editor = open(furnished);
    editor.togglePlacing("door");
    editor.aimOpening({ x: 5_000, y: 100 });
    expect(told(editor)).toBe("The base cabinet is in front of the door");
    editor.placeOpening();
    expect(marked(editor)).toHaveLength(1);
    expect(told(editor)).toBeUndefined();
  });

  test("sliding, and made wider", () => {
    const editor = open(cabinet(windowed(), 2_000, 300));
    editor.grab({ kind: "opening", id: "o1" }, { x: 5_000, y: 0 });
    editor.dragTo({ x: 2_200, y: 0 });
    expect([marked(editor), told(editor)]).toEqual([["f1 o1"], WHY]);
    editor.cancel();
    expect(marked(editor)).toEqual([]);
    editor.grab({ kind: "start-edge", id: "o1" }, { x: 4_400, y: 0 });
    editor.dragTo({ x: 3_000, y: 0 });
    expect(told(editor)).toBeUndefined();
    editor.dragTo({ x: 2_000, y: 0 });
    expect([marked(editor), told(editor)]).toEqual([["f1 o1"], WHY]);
  });

  test("sliding along what already covers it still says so", () => {
    const editor = open(cabinet(windowed(), 5_000, 300));
    editor.grab({ kind: "opening", id: "o1" }, { x: 5_000, y: 0 });
    editor.dragTo({ x: 5_200, y: 0 });
    expect(told(editor)).toBe(WHY);
  });

  test("its settings and its size mark it at once, without a label", () => {
    const editor = open(cabinet(windowed(rectangle, 900), 5_000, 300));
    expect(marked(editor)).toEqual([]);
    editor.selectOpening("o1");
    editor.typeSetting("aboveFloor", "70");
    expect(marked(editor)).toEqual(["f1 o1"]);
    expect(told(editor)).toBeUndefined();
    editor.typeSetting("aboveFloor", "90");
    expect(marked(editor)).toEqual([]);
  });
});

describe("a wall", () => {
  test("that brings a window to a piece marks both and says why", () => {
    const editor = open(cabinet(windowed(), 5_000, 1_300));
    editor.grab({ kind: "wall", id: TOP }, { x: 2_000, y: 0 });
    editor.dragTo({ x: 2_000, y: 300 });
    expect(told(editor)).toBeUndefined();
    editor.dragTo({ x: 2_000, y: 1_000 });
    expect([marked(editor), told(editor)]).toEqual([["f1 o1"], WHY]);
  });

  test("only tells what is new", () => {
    const both = withOpening(cabinet(windowed(), 5_000, 300), "o2", BOTTOM, 5_000, "door");
    const editor = open(withPiece(both, "f2", 5_000, 7_200, { kind: "base-cabinet" }));
    expect(marked(editor)).toEqual(["f1 o1"]);
    editor.grab({ kind: "wall", id: BOTTOM }, { x: 2_000, y: 8_000 });
    editor.dragTo({ x: 2_000, y: 7_990 });
    expect(told(editor)).toBeUndefined();
    editor.dragTo({ x: 2_000, y: 7_550 });
    expect(marked(editor)).toEqual(["f1 o1", "f2 o2"]);
    expect(told(editor)).toBe("The base cabinet is in front of the door");
  });
});

test("every edit is accepted with an opening covered as it is without", () => {
  // The same cabinet, too high and low enough.
  const edits = (height: number) => {
    const plan = withOpening(cabinet(windowed(partitioned(8_000)), 5_000, 300, height), "o2", TOP, 2_000, "door");
    const session = new OneFloor(plan);
    const commands = [
      call("move-piece", { piece: "f1", place: { x: 5_100, y: 300 } }),
      call("move-opening", { opening: "o1", at: 5_200 }),
      call("set-opening", { opening: "o1", width: 1_500 }),
      call("place-piece", { kind: "wardrobe", place: { x: 2_000, y: 300 } }),
      call("place-opening", { wall: TOP, at: 7_000, kind: "window" }),
      call("move-wall", { wall: TOP, distance: 500 }),
      call("move-wall", { wall: TOP, distance: -700 }),
      call("place-piece", { kind: "bookcase", place: { x: 5_300, y: 300, angle: 0 } }),
      call("set-opening", { opening: "o1", aboveFloor: 100 }),
      call("delete-pieces", { pieces: ["f1"] }),
    ];
    const answers = commands.map((command) => session.run({ commands: [command], origin: { kind: "user" } }).status);
    return { answers, steps: session.history.done.length, openings: [...session.plan.openings.values()].map(({ at }) => at) };
  };
  const [covered, free] = [edits(900), edits(700)];
  expect(covered).toEqual(free);
  expect(covered.answers).toEqual(Array(10).fill("accepted"));
});

test("a piece has settings, which close with its selection", () => {
  const editor = open(cabinet(rectangle));
  editor.selectPieceAt({ x: 2_000, y: 4_000 });
  editor.toggleSettings();
  expect(editor.getState().panel).toBe("settings");
  editor.dragTo({ x: 0, y: 0 });
  editor.select([]);
  expect(editor.getState().panel).toBeUndefined();
});
